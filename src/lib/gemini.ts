import { dataUrlToCanvas } from './vision';

export interface AiSuggestion {
  suggestedFilename: string;
  suggestedCategory: string;
  summary: string;
  totalAmount?: string;
}

export async function suggestNameAndCategoryWithGemini(
  apiKey: string,
  pageDataUrl: string,
  categories: string[]
): Promise<AiSuggestion> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Add your Gemini API key in Settings first.');
  }

  // Downscale image to ~768px max edge so API call is ultra-fast & low-token
  const canvas = await dataUrlToCanvas(pageDataUrl);
  const scale = Math.min(1, 768 / Math.max(canvas.width, canvas.height));
  const small = document.createElement('canvas');
  small.width = Math.round(canvas.width * scale);
  small.height = Math.round(canvas.height * scale);
  small.getContext('2d')!.drawImage(canvas, 0, 0, small.width, small.height);
  const smallBase64 = small.toDataURL('image/jpeg', 0.72).split(',')[1];

  const today = new Date().toISOString().slice(0, 10);
  const prompt = `You are a document filing assistant. Look at this scanned document image and return ONLY valid JSON (no markdown fences) with these keys:
- "suggestedFilename": concise filename without extension, using underscores, format YYYY-MM-DD_VendorOrTitle_ShortDetail (use document date if visible, else ${today}).
- "suggestedCategory": pick the BEST matching category from this exact list: ${JSON.stringify(categories)}.
- "summary": 1 short plain English sentence summarizing the document.
- "totalAmount": optional currency amount if this is a receipt/invoice, else "".`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(trimmedKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: 'image/jpeg', data: smallBase64 } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 140) || res.statusText}`);
  }

  const data = await res.json();
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Partial<AiSuggestion>;

  return {
    suggestedFilename: (parsed.suggestedFilename || `${today}_Document`).replace(/\.pdf$/i, ''),
    suggestedCategory: parsed.suggestedCategory || categories[0] || 'General',
    summary: parsed.summary || 'Document analyzed.',
    totalAmount: parsed.totalAmount || undefined,
  };
}
