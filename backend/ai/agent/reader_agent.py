from ai.model.my_model import my_model
import os
import json
import re

class ReaderAgent:
    def __init__(self):
        self.model = my_model
        # 阅读器：图片理解/文字提取，使用视觉模型（优先快且稳定的多模态能力）
        self.model_name = os.getenv("MODEL_READER", os.getenv("MODEL_NAME", "qwen-vl-plus"))
        self.prompt = """你是一个阅读器智能体，既能识别物品，也能识别大段文字。
请先判断图片类型（object/document/mixed），再输出JSON，严格使用以下结构：
{
  "detected_type": "object | document | mixed",
  "raw_text": "识别到的原文，若没有则为空字符串",
  "summary": "给老年用户看的简明总结",
  "key_points": ["要点1", "要点2"],
  "risk_tips": ["风险提示1", "风险提示2"]
}
要求：
1) detected_type 必须是 object/document/mixed 之一
2) key_points、risk_tips 必须为数组（可空数组）
3) 如果检测到长文档（document/mixed），raw_text 必须尽可能完整逐行转写，不要省略句子
4) 对于长文档，summary 只做简明总结，raw_text 才是完整内容
5) 只返回JSON，不要其他说明"""

        self.ocr_prompt = """你是高精度OCR转写助手。请只做一件事：把图片中所有可见中文/英文/数字/标点尽可能完整逐行转写。
要求：
1) 不要总结，不要解释，不要补充背景
2) 保留原文段落顺序
3) 如果个别字看不清，用“□”占位，不要整句省略
4) 只输出转写结果纯文本"""

        self.analysis_prompt_template = """你是阅读理解助手。基于下面OCR原文与图片整体语义，输出JSON：
{
  "detected_type": "object | document | mixed",
  "summary": "给老年用户看的简明总结",
  "key_points": ["要点1", "要点2"],
  "risk_tips": ["风险提示1", "风险提示2"]
}
要求：
1) 只返回JSON
2) detected_type 只能是 object/document/mixed
3) key_points、risk_tips 必须是数组（可空）
OCR原文如下：
{raw_text}"""

    def _extract_raw_text(self, image_base64: str) -> str:
        """第一阶段：优先做完整OCR，避免长文漏字。"""
        text = self.model.call(
            self.ocr_prompt,
            image_base64=image_base64,
            model_name=self.model_name,
            temperature=0.0,
            max_tokens=3800,
            timeout_s=float(os.getenv("READER_OCR_TIMEOUT_SECONDS", "70")),
            use_mock_fallback=False,
        )
        return (text or "").strip()

    def _analyze_with_raw_text(self, image_base64: str, raw_text: str) -> dict:
        """第二阶段：基于OCR结果做结构化理解。"""
        prompt = self.analysis_prompt_template.format(raw_text=raw_text[:6000] if raw_text else "（无）")
        content = self.model.call(
            prompt,
            image_base64=image_base64,
            model_name=self.model_name,
            temperature=0.2,
            max_tokens=1200,
            timeout_s=float(os.getenv("READER_ANALYSIS_TIMEOUT_SECONDS", "45")),
            use_mock_fallback=False,
        )
        cleaned = (content or "").replace("```json", "").replace("```", "").strip()
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            cleaned = match.group(0)
        data = json.loads(cleaned)

        detected_type = data.get("detected_type", "document")
        if detected_type not in {"object", "document", "mixed"}:
            detected_type = "document"

        return {
            "detected_type": detected_type,
            "summary": data.get("summary", "") or "未提取到有效总结",
            "key_points": data.get("key_points", []) if isinstance(data.get("key_points", []), list) else [],
            "risk_tips": data.get("risk_tips", []) if isinstance(data.get("risk_tips", []), list) else [],
        }
    
    def analyze_image(self, image_base64: str) -> dict:
        raw_text = ""
        try:
            raw_text = self._extract_raw_text(image_base64) or ""
        except Exception as e:
            return {
                "detected_type": "document",
                "raw_text": "",
                "summary": "无法识别图片文字，请尝试更清晰拍摄或分段拍摄。",
                "key_points": [],
                "risk_tips": [],
                "message": f"OCR阶段失败: {str(e)}",
            }

        try:
            analysis = self._analyze_with_raw_text(image_base64, raw_text)
            return {
                "detected_type": analysis["detected_type"],
                "raw_text": raw_text,
                "summary": analysis["summary"],
                "key_points": analysis["key_points"],
                "risk_tips": analysis["risk_tips"],
                "message": "分析成功",
            }
        except Exception as e:
            # 结构化阶段失败时，仍返回OCR原文，避免大段文字“全丢失”。
            fallback_summary = raw_text[:300] + ("..." if len(raw_text) > 300 else "")
            return {
                "detected_type": "document",
                "raw_text": raw_text,
                "summary": fallback_summary or "已提取部分原文，请查看完整识别原文区域。",
                "key_points": [],
                "risk_tips": [],
                "message": f"结构化阶段失败: {str(e)}",
            }


reader_agent = ReaderAgent()
