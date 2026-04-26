import json
import os
import httpx
from typing import Optional, Dict, Any, List
from pathlib import Path


def _load_env_file() -> None:
    """轻量加载 backend/.env（仅补齐未设置变量）。"""
    env_path = Path(__file__).resolve().parents[2] / ".env"
    if not env_path.exists():
        return

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value

class MyModel:
    def __init__(self):
        _load_env_file()
        self.model_name = os.getenv('MODEL_NAME', 'qwen3.5-plus')
        self.api_key = os.getenv('OPENAI_API_KEY', '')
        self.api_base = os.getenv('OPENAI_API_BASE', 'https://dashscope.aliyuncs.com/compatible-mode/v1')
        self.request_timeout = float(os.getenv("MODEL_REQUEST_TIMEOUT_SECONDS", "60"))
        self.config = {
            "temperature": 0.7,
            "max_tokens": 1000,
            "top_p": 0.9
        }
    
    def _request_completion(
        self,
        prompt: str,
        image_base64: Optional[str] = None,
        model_name: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        top_p: Optional[float] = None,
        timeout_s: Optional[float] = None,
    ) -> str:
        if not self.api_key:
            raise Exception("未配置 OPENAI_API_KEY")

        if image_base64:
            content = [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_base64}"}}
            ]
        else:
            content = prompt

        response = httpx.post(
            f"{self.api_base}/chat/completions",
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {self.api_key}"
            },
            json={
                "model": model_name or self.model_name,
                "messages": [
                    {"role": "user", "content": content}
                ],
                "temperature": self.config["temperature"] if temperature is None else temperature,
                "max_tokens": self.config["max_tokens"] if max_tokens is None else max_tokens,
                "top_p": self.config["top_p"] if top_p is None else top_p
            },
            timeout=self.request_timeout if timeout_s is None else timeout_s
        )

        if response.status_code != 200:
            raise Exception(f"API调用失败: {response.status_code} - {response.text}")

        data = response.json()
        return data['choices'][0]['message']['content']

    def call(
        self,
        prompt: str,
        image_base64: Optional[str] = None,
        model_name: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        top_p: Optional[float] = None,
        timeout_s: Optional[float] = None,
        use_mock_fallback: bool = True,
    ) -> str:
        """调用通义千问API生成文本"""
        try:
            return self._request_completion(
                prompt,
                image_base64=image_base64,
                model_name=model_name,
                temperature=temperature,
                max_tokens=max_tokens,
                top_p=top_p,
                timeout_s=timeout_s,
            )
        except Exception as e:
            if not use_mock_fallback:
                raise
            print(f"API调用失败，使用模拟响应: {e}")
            return self._get_mock_response(prompt)

    def health_check(self) -> Dict[str, Any]:
        """探测模型链路可用性（不走模拟响应）。"""
        try:
            reply = self._request_completion("请回复：ok")
            return {
                "ok": True,
                "model": self.model_name,
                "api_base": self.api_base,
                "reply_preview": (reply or "")[:80]
            }
        except Exception as e:
            return {
                "ok": False,
                "model": self.model_name,
                "api_base": self.api_base,
                "error": str(e)
            }
    
    def _get_mock_response(self, prompt: str) -> str:
        """获取模拟响应"""
        if "帮助" in prompt or "步骤" in prompt:
            return "打开手机主屏幕\n找到并点击设置图标\n在设置中找到相关选项\n按照提示完成操作"
        elif "推荐" in prompt or "联系人" in prompt:
            return "推荐：儿子、女儿、主要家庭成员"
        elif "图片" in prompt or "分析" in prompt:
            return "图片内容：这是一张包含文字的图片，需要进一步识别。"
        else:
            return "感谢您的提问，我来为您解答。"
    
    def __call__(self, prompt: str) -> str:
        """使模型可调用"""
        return self.call(prompt)
    
    def get_model(self):
        """获取模型实例"""
        return self


my_model = MyModel()


