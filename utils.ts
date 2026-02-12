
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

// @ts-ignore
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

export const SOUNDSCAPES = [
  { id: 'none', label: 'No Sound', url: '' },
  { id: 'ambient', label: 'Street Night Ambient', url: 'https://www.gstatic.com/aistudio/starter-apps/type-motion/ambient_loop.mp3' },
  { id: 'tech', label: 'Heavy Bass Hum', url: 'https://www.gstatic.com/aistudio/starter-apps/type-motion/tech_loop.mp3' },
  { id: 'nature', label: 'Windy Alley Pulse', url: 'https://www.gstatic.com/aistudio/starter-apps/type-motion/nature_loop.mp3' },
  { id: 'impact', label: 'Cinematic Boom', url: 'https://www.gstatic.com/aistudio/starter-apps/type-motion/reveal_impact.mp3' },
];

export const TEXT_EFFECTS = [
  { id: 'gothic', label: 'Old English Chrome', prompt: 'Text in sharp, Chicano-style Old English gothic lettering made of polished heavy chrome with dark reflections.' },
  { id: 'gold-chain', label: 'Solid Gold Link', prompt: 'Text appears as heavy 24k gold links, deeply embossed and shining with a luxury street aesthetic.' },
  { id: 'graffiti', label: 'Street Mural', prompt: 'Bold 3D graffiti bubble letters with crisp outlines, inspired by Chicano street art murals, vibrant yet gritty.' },
  { id: 'obsidian', label: 'Dark Obsidian', prompt: 'Text carved from black volcanic glass, sharp edges, reflecting dim street lights in a noir setting.' },
  { id: 'bandana', label: 'Paisley Fabric', prompt: 'Text texture is a black and white paisley bandana pattern, embossed and 3D with realistic fabric folds.' },
  { id: 'smoke', label: 'Exhale Vapor', prompt: 'Text formed by dense, swirling gray smoke against a dark background, ghostly and ephemeral.' },
  { id: 'tattoo', label: 'Inked Skin', prompt: 'Text styled as a high-detail black and grey fine-line tattoo, looking like it is raised off a textured surface.' },
];

export const GEOMETRY_EFFECTS = [
  { id: 'deep-extrusion', label: 'Deep Extrusion', prompt: 'with massive 3D depth, heavy side-wall extrusions, and industrial block construction' },
  { id: 'prismatic-bevel', label: 'Prismatic Bevel', prompt: 'featuring sharp diamond-cut prismatic beveled edges that create dramatic light glints' },
  { id: 'floating-offset', label: 'Floating Offset', prompt: 'rendered as a floating 3D layer with a distinct drop shadow and multi-layered depth' },
  { id: 'rounded-contour', label: 'Rounded Contour', prompt: 'with smooth, high-gloss rounded contours and liquid-like organic beveling' },
  { id: 'beveled-inlay', label: 'Beveled Inlay', prompt: 'set into the surface as a deep beveled inlay, carved with precision and recessed depth' },
];

export const OVERLAY_POSITIONS = [
  { id: 'bottom', label: 'Bottom', classes: 'bottom-12 left-0 right-0 text-center' },
  { id: 'top', label: 'Top', classes: 'top-12 left-0 right-0 text-center' },
  { id: 'center', label: 'Center', classes: 'inset-0 flex items-center justify-center' },
];

export const getRandomStyle = (): string => {
  const styles = [
    "in front of a customized lowrider with bouncing hydraulics at midnight",
    "illuminated by a single flickering street lamp in a dark urban alley",
    "surrounded by floating chrome chains and heavy smoke in a luxury garage",
    "reflected in the polished hood of a classic impala under purple neon lights",
    "appearing as a massive mural on a brick wall in East LA at sunset",
    "etched into a gold-plated steering wheel with intricate floral engravings",
    "floating above a rain-slicked concrete street with deep noir shadows",
    "surrounded by a silhouette of a person wearing a fedora and bandana",
    "integrated into a scene with a low-angle shot of palm trees and street wires",
    "formed by glowing sparks from a hydraulic scrape on the asphalt"
  ];
  return styles[Math.floor(Math.random() * styles.length)];
};

export const cleanBase64 = (data: string): string => {
  return data.replace(/^data:.*,/, '');
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
  });
};

export const renderFontSample = async (fontFile: File, text: string): Promise<string> => {
  const fontName = `CustomFont_${Date.now()}`;
  const fontBuffer = await fontFile.arrayBuffer();
  const fontFace = new FontFace(fontName, fontBuffer);
  
  try {
    const loadedFace = await fontFace.load();
    document.fonts.add(loadedFace);
    
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Canvas context failed");
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'white';
    ctx.font = `bold 120px ${fontName}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    
    return canvas.toDataURL('image/png');
  } catch (err) {
    console.error("Font rendering failed:", err);
    throw new Error("Could not process font file.");
  }
};

export const createGifFromVideo = async (videoUrl: string): Promise<Blob> => {
  if (typeof GIFEncoder !== 'function') {
    throw new Error("GIF library failed to load correctly.");
  }

  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = "anonymous";
    video.src = videoUrl;
    video.muted = true;
    
    video.onloadedmetadata = async () => {
      try {
        const duration = video.duration || 5; 
        const width = 400; 
        let height = Math.floor((video.videoHeight / video.videoWidth) * width);
        if (height % 2 !== 0) height -= 1;

        const fps = 10;
        const totalFrames = Math.floor(duration * fps);
        
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        
        if (!ctx) throw new Error("Could not get canvas context");
        const gif = GIFEncoder();
        
        for (let i = 0; i < totalFrames; i++) {
          await new Promise(r => setTimeout(r, 0));
          const time = i / fps;
          video.currentTime = time;
          await new Promise<void>((r) => {
             const seekHandler = () => {
               video.removeEventListener('seeked', seekHandler);
               r();
             };
             video.addEventListener('seeked', seekHandler);
          });
          
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const { data } = imageData;
          const palette = quantize(data, 256);
          const index = applyPalette(data, palette);
          gif.writeFrame(index, width, height, { palette, delay: 1000 / fps });
        }
        
        gif.finish();
        const buffer = gif.bytes();
        resolve(new Blob([buffer], { type: 'image/gif' }));
      } catch (e) {
        console.error("GIF Generation Error:", e);
        reject(e);
      }
    };
    
    video.onerror = () => reject(new Error("Video load failed"));
    video.load(); 
  });
};

export const TYPOGRAPHY_SUGGESTIONS = [
  { id: 'cinematic-3d', label: 'Cinematic 3D', prompt: 'Bold, dimensional 3D text with realistic lighting and shadows' },
  { id: 'neon-cyber', label: 'Neon Cyber', prompt: 'Glowing neon tube typography, cyberpunk aesthetic, vibrant bloom' },
  { id: 'elegant-serif', label: 'Elegant Serif', prompt: 'Refined, high-contrast serif typography, luxury editorial look' },
  { id: 'bold-sans', label: 'Bold Sans', prompt: 'Massive, heavy sans-serif typography, geometric and impactful' },
  { id: 'handwritten', label: 'Handwritten', prompt: 'Organic, flowing handwritten brush script, artistic and personal' },
  { id: 'retro-80s', label: 'Retro 80s', prompt: 'Chrome-plated, synthwave style typography with horizon lines and sparkles' },
  { id: 'liquid-metal', label: 'Liquid Metal', prompt: 'Fluid, melting chrome typography, surreal and reflective' },
  { id: 'botanical', label: 'Botanical', prompt: 'Typography intertwined with vines, flowers, and organic nature elements' },
];
