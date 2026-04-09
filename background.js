chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "translate") {
    handleTranslation(request.text).then(sendResponse);
    return true; 
  }
});

async function handleTranslation(text) {
  const data = await chrome.storage.local.get(['apiKey', 'sourceLang', 'targetLang']);
  
  if (!data.apiKey) {
    return { success: false, error: "未设置 API Key，请点击右上角插件图标进行设置。" };
  }

  const targetLang = data.targetLang || 'zh';
  const sourceLang = data.sourceLang === 'auto' ? '' : ` from ${data.sourceLang}`;

  try {
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${data.apiKey}`
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          {
            "role": "system", 
            "content": `You are a professional translator. Translate the user's text into ${targetLang}${sourceLang}. Only return the translated text. Do NOT add any explanations, notes, or quotes. Keep all HTML tags intact.`
          },
          {
            "role": "user", 
            "content": text
          }
        ],
        temperature: 0.2 // 低温度保证代码和标签更稳定
      })
    });

    if (!response.ok) {
      const errInfo = await response.json();
      throw new Error(errInfo.error?.message || `HTTP Error ${response.status}`);
    }

    const result = await response.json();
    
    // Token 统计
    if (result.usage && result.usage.total_tokens) {
      updateTokenCount(result.usage.total_tokens);
    }

    return { 
      success: true, 
      translatedText: result.choices[0].message.content 
    };

  } catch (error) {
    console.error("Deepseek 翻译请求失败:", error);
    return { success: false, error: error.message };
  }
}

async function updateTokenCount(usedTokens) {
  const data = await chrome.storage.local.get(['totalTokens']);
  const currentTokens = data.totalTokens || 0;
  chrome.storage.local.set({ totalTokens: currentTokens + usedTokens });
}