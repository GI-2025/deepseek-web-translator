document.addEventListener('DOMContentLoaded', () => {
  const apiKeyInput = document.getElementById('apiKey');
  const fabSizeInput = document.getElementById('fabSize');
  const fabSizeVal = document.getElementById('fabSizeVal');
  const saveBtn = document.getElementById('saveBtn');
  const statusDiv = document.getElementById('status');
  const tokenCountSpan = document.getElementById('tokenCount');
  const resetTokenBtn = document.getElementById('resetTokenBtn'); // 新增

  let selectedConfig = {
    sourceLang: 'auto',
    targetLang: 'zh'
  };

  function getOptionText(optionsId, value) {
    const option = document.querySelector(`#${optionsId} .option[data-value="${value}"]`);
    return option ? option.innerText : '';
  }

  // 初始化加载
  chrome.storage.local.get(['apiKey', 'sourceLang', 'targetLang', 'fabSize', 'totalTokens'], (result) => {
    if (result.apiKey) apiKeyInput.value = result.apiKey;
    if (result.totalTokens) tokenCountSpan.textContent = result.totalTokens.toLocaleString();
    
    if (result.sourceLang) {
      selectedConfig.sourceLang = result.sourceLang;
      const text = getOptionText('sourceLangOptions', result.sourceLang);
      if(text) document.getElementById('sourceLangText').innerText = text;
    }
    if (result.targetLang) {
      selectedConfig.targetLang = result.targetLang;
      const text = getOptionText('targetLangOptions', result.targetLang);
      if(text) document.getElementById('targetLangText').innerText = text;
    }

    if (result.fabSize) {
        fabSizeInput.value = result.fabSize;
        fabSizeVal.textContent = result.fabSize + '%';
    }
  });

  // ==========================================
  // 下拉菜单组件交互逻辑
  // ==========================================
  function setupCustomSelect(containerId, textId, optionsId, configKey) {
    const container = document.getElementById(containerId);
    const textSpan = document.getElementById(textId);
    const optionsDiv = document.getElementById(optionsId);

    container.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('.custom-select').forEach(c => {
        if(c !== container) c.classList.remove('active');
      });
      container.classList.toggle('active');
    });

    optionsDiv.querySelectorAll('.option').forEach(option => {
      option.addEventListener('click', () => {
        const val = option.dataset.value;
        const label = option.innerText;
        
        textSpan.innerText = label;
        selectedConfig[configKey] = val; 
        container.classList.remove('active');
      });
    });
  }

  setupCustomSelect('sourceLangContainer', 'sourceLangText', 'sourceLangOptions', 'sourceLang');
  setupCustomSelect('targetLangContainer', 'targetLangText', 'targetLangOptions', 'targetLang');

  document.addEventListener('click', () => {
    document.querySelectorAll('.custom-select').forEach(c => c.classList.remove('active'));
  });

  // ==========================================
  // 滑块实时预览逻辑
  // ==========================================
  fabSizeInput.addEventListener('input', () => {
    const newSize = fabSizeInput.value;
    fabSizeVal.textContent = newSize + '%';

    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      const activeTab = tabs[0];
      if (activeTab && activeTab.url && !activeTab.url.startsWith('edge://') && !activeTab.url.startsWith('chrome://')) {
        chrome.tabs.sendMessage(activeTab.id, {
          action: "updateFabSizePreview",
          size: newSize
        }, function(response) {
          if (chrome.runtime.lastError) {}
        });
      }
    });
  });

  // ==========================================
  // 【新增】：Token 清零逻辑
  // ==========================================
  resetTokenBtn.addEventListener('click', () => {
    // 浏览器原生的确认弹窗，防止误触
    const isConfirmed = confirm("确定要清零 Token 消耗统计吗？\n（此操作不可恢复）");
    if (isConfirmed) {
      chrome.storage.local.set({ totalTokens: 0 }, () => {
        tokenCountSpan.textContent = '0';
        statusDiv.style.color = '#34C759'; 
        statusDiv.textContent = 'Token 已清零！';
        setTimeout(() => { statusDiv.textContent = ''; }, 2000);
      });
    }
  });

  // ==========================================
  // 保存设置逻辑
  // ==========================================
  saveBtn.addEventListener('click', () => {
    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
      statusDiv.style.color = '#FF3B30'; 
      statusDiv.textContent = 'API 密钥不能为空！';
      return;
    }

    chrome.storage.local.set({
      apiKey: apiKey,
      sourceLang: selectedConfig.sourceLang,
      targetLang: selectedConfig.targetLang,
      fabSize: parseInt(fabSizeInput.value, 10)
    }, () => {
      statusDiv.style.color = '#34C759'; 
      statusDiv.textContent = '设置保存成功！';
      setTimeout(() => { statusDiv.textContent = ''; }, 2000);
    });
  });
});