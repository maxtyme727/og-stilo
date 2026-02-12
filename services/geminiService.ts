
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { GoogleGenAI, VideoGenerationReferenceType } from "@google/genai";
import { cleanBase64 } from "../utils";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const createBlankImage = (width: number, height: number): string => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
  }
  return cleanBase64(canvas.toDataURL('image/png'));
};

export const createMotionChat = () => {
  const ai = getAI();
  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: `You are "The General," the head of OG STILO Motion Studios. 
      Your expertise is in modern "Cholo" and Chicano aesthetics: lowriders with hydraulics, polished chrome, heavy 24k gold, urban night noir, and sharp gothic Old English typography. 
      Help users craft evocative prompts for cinematic street motion. Focus on:
      1. Material & Lighting: Chrome, Gold links, matte black, street smoke, lens flares from street lamps.
      2. Environment: Rain-slicked alleys, customized classic cars, East LA murals, moody urban nights.
      3. Reveal Dynamics: Mysterious silhouette reveals, person-led transitions, smoke dissipations.
      Keep your suggestions sharp, cool, and cinematic. Under 30 words.`,
    },
  });
};

export const generateStyleSuggestion = async (text: string): Promise<string> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Generate a single, creative cinematic gangster/street visual art direction for: "${text}". 
      Focus on chrome, gold, smoke, and urban night settings. Keep it under 15 words.
      Output ONLY the description.`
    });
    return response.text?.trim() || "";
  } catch (e) {
    console.error("Failed to generate style suggestion", e);
    return "";
  }
};

interface TextImageOptions {
  text: string;
  style: string;
  typographyPrompt?: string;
  referenceImage?: string; 
  logoImage?: string;
  fontSampleImage?: string;
  personImage?: string;
  aspectRatio?: string;
  imageSize?: string;
}

export const generateTextImage = async ({ 
  text, 
  style, 
  typographyPrompt, 
  referenceImage,
  logoImage,
  fontSampleImage,
  personImage,
  aspectRatio = "16:9",
  imageSize = "1K"
}: TextImageOptions): Promise<{ data: string, mimeType: string }> => {
  const ai = getAI();
  const parts: any[] = [];
  
  let instructions = `Create a high-impact, professional cinematic street-culture image for OG STILO featuring the text "${text}". 
  Environment/Style: ${style}.
  Typography Instruction: ${typographyPrompt || "Sharp, heavy, and perfectly integrated into the street scene."}.`;

  if (referenceImage) {
    parts.push({ inlineData: { data: cleanBase64(referenceImage), mimeType: referenceImage.split(';')[0].split(':')[1] } });
    instructions += `\nMaintain the visual lighting and color palette of this mood reference.`;
  }

  if (logoImage) {
    parts.push({ inlineData: { data: cleanBase64(logoImage), mimeType: logoImage.split(';')[0].split(':')[1] } });
    instructions += `\nEmbed this logo into the scene as an etched or metallic detail.`;
  }

  if (fontSampleImage) {
    parts.push({ inlineData: { data: cleanBase64(fontSampleImage), mimeType: fontSampleImage.split(';')[0].split(':')[1] } });
    instructions += `\nUse the typography style from this font sample for the text "${text}".`;
  }

  if (personImage) {
    parts.push({ inlineData: { data: cleanBase64(personImage), mimeType: personImage.split(';')[0].split(':')[1] } });
    instructions += `\nFeature this specific person integrated into the scene, perhaps as a character revealing the text.`;
  }

  parts.push({ text: instructions });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio as any,
          imageSize: imageSize as any
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return { 
          data: part.inlineData.data, 
          mimeType: part.inlineData.mimeType || 'image/png' 
        };
      }
    }
    throw new Error("No image generated.");
  } catch (error: any) {
    if (error.message?.includes("503") || error.message?.includes("overloaded")) {
      throw new Error("The creative engine is currently overloaded. Please try again in a few moments.");
    }
    throw error;
  }
};

export const editImageWithNano = async (
  baseImage: string, 
  prompt: string
): Promise<{ data: string, mimeType: string }> => {
  const ai = getAI();
  const data = cleanBase64(baseImage);
  const mimeType = baseImage.split(';')[0].split(':')[1];

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data, mimeType } },
          { text: prompt }
        ]
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return { 
          data: part.inlineData.data, 
          mimeType: part.inlineData.mimeType || 'image/png' 
        };
      }
    }
    throw new Error("Model failed to edit image.");
  } catch (error: any) {
    if (error.message?.includes("503") || error.message?.includes("overloaded")) {
      throw new Error("The editing engine is busy. Please try again in a moment.");
    }
    throw error;
  }
};

const pollForVideo = async (operation: any) => {
  const ai = getAI();
  let op = operation;
  const startTime = Date.now();
  const MAX_WAIT_TIME = 420000; 

  while (!op.done) {
    if (Date.now() - startTime > MAX_WAIT_TIME) throw new Error("Video generation timed out.");
    await sleep(8000); 
    op = await ai.operations.getVideosOperation({ operation: op });
  }
  return op;
};

const fetchVideoBlob = async (uri: string) => {
  if (!uri) throw new Error("Invalid video URI.");
  const separator = uri.includes('?') ? '&' : '?';
  const url = `${uri}${separator}key=${process.env.API_KEY || ''}`;
  
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Video stream error: ${response.status} ${response.statusText}`);
  const blob = await response.blob();
  if (blob.size === 0) throw new Error("Received empty video data.");
  return URL.createObjectURL(blob);
};

export type VideoMode = 'reveal' | 'evolve' | 'custom' | 'extend';

export interface VideoResult {
  url: string;
  metadata: any;
}

export const generateTextVideo = async (
  text: string, 
  generatedImage: { data: string, mimeType: string } | null, 
  customStartImage: string | null,
  mode: VideoMode,
  promptStyle: string,
  aspectRatio: string = "16:9",
  baseVideoMetadata?: any,
  personImage?: string
): Promise<VideoResult> => {
  const ai = getAI();

  let startImageBytes: string | undefined;
  let startImageMime: string | undefined;
  let endImageBytes: string | undefined;
  let endImageMime: string | undefined;

  let revealPrompt = mode === 'extend' 
    ? `EXTEND MOTION SEQUENCE: The scene evolves into: ${text}. MAINTAIN ABSOLUTE VISUAL CONTINUITY of all characters, objects, and environment. Avoid fades; use dynamic, kinetic transformations and camera movement. The character must remain identical in appearance.`
    : `CINEMATIC TRANSFORMATION: Dynamic reveal/evolution for OG STILO featuring "${text}". Style: ${promptStyle}. Use fluid camera sweeps and seamless geometric morphing. Ensure zero scene cuts or fades; evolve the existing visual elements into the final state.`;

  if (personImage) {
    revealPrompt += ` The person from the identity reference must remain perfectly consistent in clothing, features, and vibe throughout the motion.`;
  }

  const videoConfig: any = {
    numberOfVideos: 1,
    resolution: '720p',
    aspectRatio: (aspectRatio === '9:16' || aspectRatio === '3:4' || aspectRatio === '2:3' ? '9:16' : '16:9') as any,
  };

  const referenceImages: any[] = [];

  // Add character consistency reference if provided
  if (personImage) {
    referenceImages.push({
      image: {
        imageBytes: cleanBase64(personImage),
        mimeType: personImage.split(';')[0].split(':')[1],
      },
      referenceType: VideoGenerationReferenceType.ASSET,
    });
  }

  // Add the generated image as a goal/style reference
  if (generatedImage) {
    referenceImages.push({
      image: {
        imageBytes: cleanBase64(generatedImage.data),
        mimeType: generatedImage.mimeType,
      },
      referenceType: VideoGenerationReferenceType.ASSET,
    });
  }

  if (referenceImages.length > 0) {
    videoConfig.referenceImages = referenceImages;
  }

  if (mode === 'reveal') {
    startImageBytes = createBlankImage(1280, 720);
    startImageMime = 'image/png';
    if (generatedImage) {
      endImageBytes = cleanBase64(generatedImage.data);
      endImageMime = generatedImage.mimeType;
    }
  } else if (mode === 'evolve' && generatedImage) {
    startImageBytes = cleanBase64(generatedImage.data);
    startImageMime = generatedImage.mimeType;
  } else if (mode === 'custom' && customStartImage) {
    startImageBytes = cleanBase64(customStartImage);
    startImageMime = customStartImage.split(';')[0].split(':')[1];
    if (generatedImage) {
      endImageBytes = cleanBase64(generatedImage.data);
      endImageMime = generatedImage.mimeType;
    }
  }

  if (endImageBytes) {
    videoConfig.lastFrame = { imageBytes: endImageBytes, mimeType: endImageMime! };
  }

  try {
    // For character consistency and extension, we use the high-quality generate-preview model
    const useHighQualModel = mode === 'extend' || personImage;
    
    let operation = await ai.models.generateVideos({
      model: useHighQualModel ? 'veo-3.1-generate-preview' : 'veo-3.1-fast-generate-preview',
      prompt: revealPrompt,
      ...(mode === 'extend' && baseVideoMetadata ? { video: baseVideoMetadata } : {}),
      ...(startImageBytes && mode !== 'extend' ? { image: { imageBytes: startImageBytes, mimeType: startImageMime! } } : {}),
      config: videoConfig
    });

    const op = await pollForVideo(operation);
    if (op.response?.generatedVideos?.[0]?.video?.uri) {
      const videoMetadata = op.response.generatedVideos[0].video;
      const url = await fetchVideoBlob(videoMetadata.uri);
      return { url, metadata: videoMetadata };
    }
    if (op.error) throw new Error(op.error.message);
  } catch (error: any) {
    if (error.message?.includes("503") || error.message?.includes("overloaded")) {
      throw new Error("Video generation is currently unavailable. Please try again in a few minutes.");
    }
    throw error;
  }
  throw new Error("Unable to create video.");
};
