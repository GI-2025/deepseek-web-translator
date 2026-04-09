function getValidTextNodes() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: function(node) {
      const parentTag = node.parentElement ? node.parentElement.tagName : '';
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'TEXTAREA', 'SVG', 'PRE'].includes(parentTag)) return NodeFilter.FILTER_REJECT;
      const text = node.nodeValue.trim();
      if (text.length < 2 || !/[a-zA-Z\u0400-\u04FF\u0500-\u052F]/.test(text)) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = [];
  let currentNode;
  while (currentNode = walker.nextNode()) nodes.push(currentNode);
  return nodes;
}

let translationState = 'IDLE'; 
let originalData = []; 
let taskChunks = [];       
let currentTaskIndex = 0;  
let hasCachedTranslation = false;

function createTranslateFAB() {
  if (document.getElementById('deepseek-fab-container')) return;

  const container = document.createElement('div');
  container.id = 'deepseek-fab-container';
  container.className = 'state-idle';

  container.innerHTML = `
    <svg id="deepseek-progress-ring" viewBox="0 0 56 56">
      <circle class="deepseek-ring-bg" cx="28" cy="28" r="26"></circle>
      <circle class="deepseek-ring-fg" cx="28" cy="28" r="26"></circle>
    </svg>
    <div id="deepseek-translate-fab">译</div>
  `;

  document.body.appendChild(container);

  chrome.storage.local.get(['deepseekFabPosition', 'fabSize'], (result) => {
    const scale = result.fabSize ? (result.fabSize / 100) : 1;
    container.style.setProperty('--fab-scale', scale);

    if (result.deepseekFabPosition) {
      container.style.right = 'auto';
      container.style.bottom = 'auto';
      const savedLeft = parseInt(result.deepseekFabPosition.left);
      const savedTop = parseInt(result.deepseekFabPosition.top);
      
      const maxW = window.innerWidth - (56 * scale);
      const maxH = window.innerHeight - (56 * scale);
      
      container.style.left = Math.max(0, Math.min(savedLeft, maxW)) + 'px';
      container.style.top = Math.max(0, Math.min(savedTop, maxH)) + 'px';
    }
  });

  // ==========================================
  // 【核心新增】：接听来自弹窗的“实时通讯”，实现秒级预览
  // ==========================================
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "updateFabSizePreview") {
      const scale = request.size / 100;
      container.style.setProperty('--fab-scale', scale);
      
      // 实时防越界保护（放大时如果超出屏幕边缘，自动往里挤）
      let currentX = parseFloat(container.style.left) || window.innerWidth - 56 - 50;
      let currentY = parseFloat(container.style.top) || window.innerHeight - 56 - 50;
      const newMaxW = window.innerWidth - (56 * scale);
      const newMaxH = window.innerHeight - (56 * scale);
      if (currentX > newMaxW) container.style.left = newMaxW + 'px';
      if (currentY > newMaxH) container.style.top = newMaxH + 'px';
    }
  });

  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes.fabSize) {
      const scale = changes.fabSize.newValue / 100;
      container.style.setProperty('--fab-scale', scale);
    }
  });

  let isDragging = false;
  let dragHasOccurred = false; 
  let hasMoved = false; 
  let startX, startY, initialX, initialY;

  container.addEventListener('mousedown', (e) => {
    isDragging = true;
    dragHasOccurred = false; 
    hasMoved = false; 
    startX = e.clientX;
    startY = e.clientY;
    
    const rect = container.getBoundingClientRect();
    initialX = rect.left;
    initialY = rect.top;
    
    e.preventDefault(); 
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!hasMoved && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      hasMoved = true;
      dragHasOccurred = true;
      container.classList.add('dragging');
      
      container.style.right = 'auto';
      container.style.bottom = 'auto';
    }

    if (hasMoved) {
      let newX = initialX + dx;
      let newY = initialY + dy;

      const maxW = window.innerWidth - container.offsetWidth;
      const maxH = window.innerHeight - container.offsetHeight;
      newX = Math.max(0, Math.min(newX, maxW));
      newY = Math.max(0, Math.min(newY, maxH));

      container.style.left = newX + 'px';
      container.style.top = newY + 'px';
    }
  });

  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      if (hasMoved) {
        container.classList.remove('dragging');
        
        const snapThreshold = 50; 
        const maxW = window.innerWidth - container.offsetWidth;
        const maxH = window.innerHeight - container.offsetHeight;
        
        let currentX = parseFloat(container.style.left);
        let currentY = parseFloat(container.style.top);

        if (currentX < snapThreshold) currentX = 0;
        else if (maxW - currentX < snapThreshold) currentX = maxW;

        if (currentY < snapThreshold) currentY = 0;
        else if (maxH - currentY < snapThreshold) currentY = maxH;

        container.style.left = currentX + 'px';
        container.style.top = currentY + 'px';

        chrome.storage.local.set({
          deepseekFabPosition: { left: container.style.left, top: container.style.top }
        });
      }
    }
  });

  container.addEventListener('click', async (e) => {
    if (dragHasOccurred) {
      e.stopPropagation();
      return;
    }

    const fabText = document.getElementById('deepseek-translate-fab');
    if (translationState === 'IDLE') {
      if (hasCachedTranslation) {
        applyCachedTranslation(originalData);
        setFABState(container, fabText, 'FINISHED', '原', 'state-finished', 100);
      } else {
        setFABState(container, fabText, 'TRANSLATING', '停', 'state-translating', 0);
        await startOrResumeTranslation(container, fabText);
      }
    } else if (translationState === 'TRANSLATING') {
      setFABState(container, fabText, 'PAUSED', '续', 'state-paused');
    } else if (translationState === 'PAUSED') {
      setFABState(container, fabText, 'TRANSLATING', '停', 'state-translating');
      await startOrResumeTranslation(container, fabText);
    } else if (translationState === 'FINISHED') {
      restoreWebPage(originalData);
      setFABState(container, fabText, 'IDLE', '译', 'state-idle', 0);
    }
  });
}

function setFABState(container, fabText, state, text, className, progressPercent = null) {
  translationState = state;
  fabText.innerText = text;
  container.classList.remove('state-idle', 'state-translating', 'state-paused', 'state-finished');
  container.classList.add(className);
  if (progressPercent !== null) updateProgress(progressPercent);
}

function updateProgress(percent) {
  const ring = document.querySelector('.deepseek-ring-fg');
  if (ring) {
    const circumference = 163.36;
    ring.style.strokeDashoffset = circumference - (percent / 100) * circumference;
  }
}

async function startOrResumeTranslation(container, fabText) {
  if (taskChunks.length === 0) {
    const textNodes = getValidTextNodes();
    if (textNodes.length === 0) {
      setFABState(container, fabText, 'IDLE', '译', 'state-idle', 0);
      return;
    }
    originalData.length = 0;
    textNodes.forEach(node => originalData.push({ node, originalText: node.nodeValue, translatedText: null }));
    let currentIndex = 0;
    while (currentIndex < textNodes.length) {
      const currentChunkSize = taskChunks.length < 4 ? 3 : 15; 
      taskChunks.push(textNodes.slice(currentIndex, currentIndex + currentChunkSize));
      currentIndex += currentChunkSize;
    }
  }

  const maxConcurrent = 3; 

  async function translationWorker() {
    while (currentTaskIndex < taskChunks.length) {
      if (translationState !== 'TRANSLATING') return;

      const chunkIndex = currentTaskIndex++; 
      const chunk = taskChunks[chunkIndex];
      const combinedText = chunk.map((n, i) => `[${i}] ${n.nodeValue.trim()}`).join('\n');

      try {
        const response = await new Promise((resolve, reject) => {
          chrome.runtime.sendMessage({ 
            action: "translate", 
            text: `You are a professional web translator. Translate the following indexed texts to the target language.
Strict Rule 1: You MUST keep the exact index tags like [0], [1].
Strict Rule 2: DO NOT translate proper nouns, brand names, or specific technical terms. Keep them in their original language.
Output ONLY the translated text with their index tags, one per line:\n\n` + combinedText 
          }, (res) => {
            if (chrome.runtime.lastError) return reject(new Error("通讯失败"));
            if (!res || !res.success) return reject(new Error(res ? res.error : "未知错误"));
            resolve(res);
          });
        });

        const translatedMap = {};
        response.translatedText.split('\n').forEach(line => {
          const match = line.match(/^\[(\d+)\]\s*(.*)$/);
          if (match) translatedMap[match[1]] = match[2]; 
        });
        
        chunk.forEach((node, index) => {
          if (translatedMap[index] && translatedMap[index].trim() !== '') {
            const finalTranslatedText = translatedMap[index];
            node.nodeValue = finalTranslatedText;
            const dataItem = originalData.find(item => item.node === node);
            if (dataItem) dataItem.translatedText = finalTranslatedText;
          }
        });
        
        updateProgress((currentTaskIndex / taskChunks.length) * 100);

      } catch (e) {
        console.warn(`第 ${chunkIndex} 个文本块跳过`);
      }
    }
  }

  const workers = Array.from({ length: maxConcurrent }, () => translationWorker());
  await Promise.all(workers);

  if (currentTaskIndex >= taskChunks.length && translationState === 'TRANSLATING') {
    hasCachedTranslation = true;
    setFABState(container, fabText, 'FINISHED', '原', 'state-finished', 100);
  }
}

function applyCachedTranslation(originalData) {
    originalData.forEach(item => { if (item.translatedText) item.node.nodeValue = item.translatedText; });
}

function restoreWebPage(originalData) {
  originalData.forEach(item => { item.node.nodeValue = item.originalText; });
}

createTranslateFAB();