import mammoth from "mammoth";
import { extractText } from "unpdf";

export interface ParsedDocumentContent {
  extractedText: string;
  imageBase64?: string;
}

export async function extractDocumentContent(
  buffer: Buffer,
  mimeType: string
): Promise<ParsedDocumentContent> {
  if (mimeType === "application/pdf") {
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text ?? "");
    return {
      extractedText: text.trim(),
    };
  }

  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return {
      extractedText: (result.value ?? "").trim(),
    };
  }

  if (mimeType === "image/jpeg" || mimeType === "image/png") {
    return {
      extractedText: "",
      imageBase64: buffer.toString("base64"),
    };
  }

  throw new Error(`Unsupported MIME type for extraction: ${mimeType}`);
}
