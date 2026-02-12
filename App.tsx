

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useEffect, useCallback, useRef } from 'react';
// Added ProductionItem to the imports from ./types
import { AppState, ProductionItem } from './types';
import { generateTextImage, generateTextVideo, generateStyleSuggestion, VideoMode, editImageWithNano, createMotionChat } from './services/geminiService';
import { getRandomStyle, fileToBase64, TYPOGRAPHY_SUGGESTIONS, createGifFromVideo, renderFontSample, SOUNDSCAPES, OVERLAY_POSITIONS, TEXT_EFFECTS, GEOMETRY_EFFECTS } from './utils';
import { Loader2, Clapperboard, Type, Sparkles, Image as ImageIcon, X, FileType, Wand2, Volume2, VolumeX, ChevronLeft, ChevronRight, ArrowLeft, Video as VideoIcon, Key, Stamp, CaseSensitive, DownloadCloud, Music, Settings2, Layers, Frame, Scissors, Monitor, Upload, PlayCircle, MessageCircle, Send, Check, Play, UserCircle, ShieldCheck, Database, History, Trash2, ImagePlus, Box } from 'lucide-react';

const ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'];
const IMAGE_SIZES = ['1K', '2K', '4K'];

// Using high-reliability sample videos for the carousel to avoid "source not found" errors
const MOCK_VIDEOS = [
  { 
    id: '1', 
    title: "OG Chrome Script", 
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4', 
    description: "Sharp Chicano-style chrome lettering emerging from a dark alley.",
    seedText: "ESTILO",
    seedStyle: "Text in Old English sharp chrome lettering in a dark rain-slicked urban street at night, lowrider reflections"
  },
  { 
    id: '2', 
    title: "Barrio Gold", 
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', 
    description: "24k gold links revealed behind hydraulic bouncing hydraulics.",
    seedText: "BARRIO",
    seedStyle: "Heavy 24k gold chain text in front of a customized classic impala, cinematic night lighting, sparks flying"
  },
  { 
    id: '3', 
    title: "Vato Noir", 
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', 
    description: "A mysterious silhouette revealing obsidian-carved typography.",
    seedText: "REPETO",
    seedStyle: "A silhouette of a person in a fedora revealing obsidian glass text in a noir urban alley, cinematic atmosphere"
  },
  { 
    id: '4', 
    title: "Cultura Mural", 
    videoUrl: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4', 
    description: "Dynamic street art mural transition in East LA.",
    seedText: "RAZA",
    seedStyle: "Vibrant but gritty Chicano graffiti mural on a red brick wall at sunset, urban dust particles"
  },
];

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const HeroCarousel: React.FC<{ forceMute: boolean; onTryExample: (video: any) => void }> = ({ forceMute, onTryExample }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % MOCK_VIDEOS.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-black">
      {MOCK_VIDEOS.map((video, i) => (
        <div 
          key={video.id} 
          className={`absolute inset-0 transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'opacity-0'}`}
        >
          {i === index && (
             <video
              src={video.videoUrl}
              autoPlay
              loop
              muted={forceMute}
              playsInline
              className="w-full h-full object-cover grayscale-[0.2] brightness-[0.7]"
              onError={(e) => console.warn("Video load error, check URL:", video.videoUrl)}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent pointer-events-none" />
          <div className="absolute bottom-8 left-8 right-8 lg:bottom-16 lg:left-16 lg:right-16 transition-all duration-1000 flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 mb-4">
                 <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></div>
                 <span className="text-[10px] font-black text-amber-500 uppercase tracking-[0.4em]">Cinematic Spec</span>
              </div>
              <h3 className="text-white text-4xl lg:text-7xl font-black uppercase tracking-tighter leading-none mb-4 italic">{video.title}</h3>
              <p className="text-zinc-500 text-sm lg:text-base font-medium mb-8 max-w-md">{video.description}</p>
              <button 
                onClick={(e) => { e.stopPropagation(); onTryExample(video); }}
                className="group flex items-center gap-4 px-6 py-4 lg:px-10 lg:py-5 bg-white text-zinc-950 rounded-full font-black text-[10px] lg:text-xs uppercase tracking-[0.3em] shadow-[0_20px_40px_rgba(255,255,255,0.2)] hover:bg-amber-500 transition-all hover:scale-105 active:scale-95"
              >
                <Play size={16} className="fill-current" /> Use This Aesthetic
              </button>
            </div>
          </div>
        </div>
      ))}
      <div className="absolute right-12 top-1/2 -translate-y-1/2 flex flex-col gap-4 z-20">
        {MOCK_VIDEOS.map((_, i) => (
          <button 
            key={i} 
            onClick={() => setIndex(i)}
            className={`w-1 rounded-full transition-all duration-500 ${i === index ? 'bg-amber-500 h-16 shadow-[0_0_20px_rgba(245,158,11,0.6)]' : 'bg-white/10 h-10 hover:bg-white/30'}`}
          />
        ))}
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [viewMode, setViewMode] = useState<'gallery' | 'create'>('gallery');

  const [inputText, setInputText] = useState("");
  const [inputStyle, setInputStyle] = useState("");
  const [typographyPrompt, setTypographyPrompt] = useState("");
  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [selectedGeometryId, setSelectedGeometryId] = useState<string | null>(null);

  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [logoImage, setLogoImage] = useState<string | null>(null);
  const [fontSample, setFontSample] = useState<string | null>(null);
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [videoStartImage, setVideoStartImage] = useState<string | null>(null);
  const [shouldAnimate, setShouldAnimate] = useState(true);
  const [videoMode, setVideoMode] = useState<VideoMode>('reveal');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [imageSize, setImageSize] = useState('1K');

  const [isEditMode, setIsEditMode] = useState(false);
  const [editPrompt, setEditPrompt] = useState("");

  const [history, setHistory] = useState<ProductionItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    const savedHistory = localStorage.getItem('og_stilo_vault');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to load vault", e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('og_stilo_vault', JSON.stringify(history));
  }, [history]);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([{ role: 'model', text: "Director, the set is hot. What's the vision for OG STILO? Street Noir, Chicano Gold, Urban Night—tell me the theme." }]);
  const [chatInput, setChatInput] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatInstance = useRef<any>(null);

  const [showOverlay, setShowOverlay] = useState(true);
  const [overlayPosition, setOverlayPosition] = useState('bottom');
  const [selectedSound, setSelectedSound] = useState('ambient');
  const [customSoundUrl, setCustomSoundUrl] = useState<string | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState(false);

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoMetadata, setVideoMetadata] = useState<any>(null);
  const [statusMessage, setStatusMessage] = useState("");
  
  const styleInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const fontInputRef = useRef<HTMLInputElement>(null);
  const personInputRef = useRef<HTMLInputElement>(null);
  const startFrameInputRef = useRef<HTMLInputElement>(null);
  const customSoundRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if ([AppState.GENERATING_IMAGE, AppState.GENERATING_VIDEO, AppState.PLAYING].includes(state)) setViewMode('create');
  }, [state]);

  useEffect(() => {
    if (state === AppState.PLAYING && videoSrc && audioRef.current) {
      const sound = SOUNDSCAPES.find(s => s.id === selectedSound);
      const urlToUse = selectedSound === 'custom' ? customSoundUrl : sound?.url;
      
      if (urlToUse) {
        audioRef.current.src = urlToUse;
        audioRef.current.loop = true;
        audioRef.current.muted = isAudioMuted;
        audioRef.current.play().catch(e => console.warn("Audio autoplay blocked or failed:", e));
      }
    }
  }, [state, videoSrc, selectedSound, customSoundUrl, isAudioMuted]);

  useEffect(() => {
    if (videoSrc && videoRef.current) {
      videoRef.current.load();
    }
  }, [videoSrc]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleTryExample = (video: any) => {
    setInputText(video.seedText);
    setInputStyle(video.seedStyle);
    setViewMode('create');
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatLoading) return;

    const userText = chatInput;
    setChatInput("");
    setChatMessages(prev => [...prev, { role: 'user', text: userText }]);
    setIsChatLoading(true);

    try {
      if (!chatInstance.current) {
        chatInstance.current = createMotionChat();
      }
      const result = await chatInstance.current.sendMessage({ message: userText });
      const modelText = result.text || "I'm drawing a blank. Refresh the vision.";
      setChatMessages(prev => [...prev, { role: 'model', text: modelText }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'model', text: "Error in the comms. Re-link the signal." }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const applyChatPrompt = (prompt: string) => {
    setInputStyle(prompt);
    setIsChatOpen(false);
  };

  const startProcess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && !isEditMode) return;

    const isVideoEditing = isEditMode && videoSrc;
    const isImageEditing = isEditMode && !videoSrc;

    if (isVideoEditing) {
      setState(AppState.GENERATING_VIDEO);
      setStatusMessage("OG EXTENSION IN PROGRESS...");
    } else {
      setState(AppState.GENERATING_IMAGE);
    }
    
    if (!isVideoEditing) {
      setVideoSrc(null);
      setVideoMetadata(null);
    }
    
    try {
      let finalImg: string | null = null;
      let finalVid: string | null = null;
      let finalMeta: any = null;

      if (isImageEditing) {
        if (!referenceImage && !imageSrc) throw new Error("Need a source image to edit.");
        setStatusMessage("SMART EDITING SEQUENCE...");
        const res = await editImageWithNano(imageSrc || referenceImage!, editPrompt);
        finalImg = `data:${res.mimeType};base64,${res.data}`;
        setImageSrc(finalImg);
        setState(AppState.PLAYING);
        addToHistory(inputText, inputStyle, finalImg, null, null, personImage);
        return;
      }

      if (isVideoEditing) {
        const vRes = await generateTextVideo(
          editPrompt || "Seamless street flow", 
          null, null, 'extend', "", aspectRatio, videoMetadata, personImage || undefined
        );
        finalVid = vRes.url;
        finalMeta = vRes.metadata;
        setVideoSrc(finalVid);
        setVideoMetadata(finalMeta);
        setState(AppState.PLAYING);
        setIsEditMode(false);
        setEditPrompt("");
        addToHistory(inputText, inputStyle, imageSrc, finalVid, finalMeta, personImage);
        return;
      }

      const styleToUse = inputStyle.trim() || getRandomStyle();
      const effect = TEXT_EFFECTS.find(e => e.id === selectedEffectId);
      const geometry = GEOMETRY_EFFECTS.find(g => g.id === selectedGeometryId);
      const finalTypographyPrompt = `${effect ? effect.prompt : ""} ${geometry ? geometry.prompt : ""} ${typographyPrompt}`.trim();

      setStatusMessage(`RENDERING 3D ASSETS FOR "${inputText}"...`);
      const imgRes = await generateTextImage({
        text: inputText, style: styleToUse, typographyPrompt: finalTypographyPrompt,
        referenceImage: referenceImage || undefined, logoImage: logoImage || undefined,
        fontSampleImage: fontSample || undefined, personImage: personImage || undefined,
        aspectRatio, imageSize
      });

      finalImg = `data:${imgRes.mimeType};base64,${imgRes.data}`;
      setImageSrc(finalImg);
      
      if (shouldAnimate) {
        setState(AppState.GENERATING_VIDEO);
        setStatusMessage("ANIMATING CINEMATIC SEQUENCE...");
        const vRes = await generateTextVideo(inputText, imgRes, videoStartImage, videoMode, styleToUse, aspectRatio, null, personImage || undefined);
        finalVid = vRes.url;
        finalMeta = vRes.metadata;
        setVideoSrc(finalVid);
        setVideoMetadata(finalMeta);
      }

      addToHistory(inputText, styleToUse, finalImg, finalVid, finalMeta, personImage);
      setState(AppState.PLAYING);
    } catch (err: any) {
      setStatusMessage(err.message || "Creative lock occurred.");
      setState(AppState.ERROR);
    }
  };

  const addToHistory = (text: string, style: string, img: string | null, vid: string | null, meta: any, personImg: string | null) => {
    const newItem: ProductionItem = {
      id: Math.random().toString(36).substr(2, 9),
      text,
      style,
      imageSrc: img,
      videoSrc: vid,
      videoMetadata: meta,
      personImage: personImg,
      timestamp: Date.now()
    };
    setHistory(prev => [newItem, ...prev]);
  };

  const recallProduction = (item: ProductionItem) => {
    setInputText(item.text);
    setInputStyle(item.style);
    setImageSrc(item.imageSrc);
    setVideoSrc(item.videoSrc);
    setVideoMetadata(item.videoMetadata);
    setPersonImage(item.personImage || null);
    setState(AppState.PLAYING);
    setShowHistory(false);
  };

  const reset = () => { 
    setState(AppState.IDLE); 
    setVideoSrc(null); 
    setVideoMetadata(null);
    setImageSrc(null); 
    setIsEditMode(false); 
    setEditPrompt("");
    setVideoStartImage(null);
    setVideoMode('reveal');
    setChatMessages([{ role: 'model', text: "The set is ready. What's the next production for OG STILO?" }]);
    chatInstance.current = null;
  };

  const currentOverlayPos = OVERLAY_POSITIONS.find(p => p.id === overlayPosition) || OVERLAY_POSITIONS[0];

  const renderContent = () => {
    if (state === AppState.ERROR) return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center animate-in zoom-in-95">
        <div className="bg-red-500/10 text-red-500 px-8 py-6 rounded-3xl border border-red-500/20 max-w-md mb-8">
          <p className="font-black uppercase tracking-widest italic mb-2">System Error</p>
          <p className="text-sm font-medium opacity-80">{statusMessage}</p>
        </div>
        <button onClick={reset} className="px-10 py-4 bg-zinc-900 text-white font-black rounded-2xl shadow-xl uppercase tracking-widest text-[10px]">Return to Lab</button>
      </div>
    );

    if ([AppState.GENERATING_IMAGE, AppState.GENERATING_VIDEO, AppState.PLAYING].includes(state)) return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 md:p-12 bg-zinc-950 relative">
        <div className={`flex items-center gap-4 px-6 py-3 rounded-full mb-10 transition-all ${state === AppState.PLAYING ? 'opacity-0 h-0 scale-95' : 'bg-zinc-900 shadow-2xl border border-zinc-800'}`}>
           <Loader2 size={18} className="animate-spin text-amber-500" />
           <span className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-400 italic">{statusMessage}</span>
        </div>
        
        <div className="relative w-full max-w-6xl aspect-video bg-zinc-900 rounded-[3rem] overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.8)] group flex items-center justify-center border border-zinc-800">
          {(state === AppState.GENERATING_IMAGE || state === AppState.GENERATING_VIDEO) && (!imageSrc && !videoSrc) && (
            <div className="flex flex-col items-center gap-8">
              <div className="relative">
                <div className="w-24 h-24 border-8 border-zinc-800 rounded-full"></div>
                <div className="absolute inset-0 w-24 h-24 border-8 border-amber-500 border-t-transparent rounded-full animate-spin"></div>
              </div>
              <p className="text-zinc-600 font-black uppercase tracking-[0.4em] text-[12px] italic">Developing Vision...</p>
            </div>
          )}
          {imageSrc && !videoSrc && (
            <div className="relative w-full h-full flex items-center justify-center">
              <img src={imageSrc} className="max-w-full max-h-full object-contain animate-in fade-in duration-1000" />
              {showOverlay && !isEditMode && (
                <div className={`absolute p-10 pointer-events-none ${currentOverlayPos.classes}`}>
                  <h2 className="text-5xl md:text-8xl font-black text-white drop-shadow-[0_10px_30px_rgba(0,0,0,0.9)] uppercase tracking-tighter italic animate-tracking-in-expand">{inputText}</h2>
                </div>
              )}
            </div>
          )}
          {videoSrc && (
            <div className="relative w-full h-full flex items-center justify-center bg-black">
              <video 
                ref={videoRef} src={videoSrc} autoPlay loop playsInline className="max-w-full max-h-full grayscale-[0.05]" 
                onPlay={() => audioRef.current?.play()} onPause={() => audioRef.current?.pause()}
              />
              <audio ref={audioRef} />
              {showOverlay && (
                <div className={`absolute p-10 pointer-events-none ${currentOverlayPos.classes}`}>
                  <h2 className="text-5xl md:text-8xl font-black text-white drop-shadow-[0_10px_30px_rgba(0,0,0,0.9)] uppercase tracking-tighter italic animate-tracking-in-expand">{inputText}</h2>
                </div>
              )}
            </div>
          )}
          
          <div className="absolute bottom-10 right-10 flex items-center gap-4 opacity-0 group-hover:opacity-100 transition-opacity z-40">
            {videoSrc && (
              <button onClick={() => setIsAudioMuted(!isAudioMuted)} title="Mute/Unmute" className="p-5 bg-black/60 backdrop-blur-xl rounded-2xl text-white hover:bg-amber-500 hover:text-zinc-950 transition-all shadow-2xl">
                {isAudioMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
              </button>
            )}
            <button onClick={() => setShowOverlay(!showOverlay)} title="Toggle Text Overlay" className={`p-5 backdrop-blur-xl rounded-2xl transition-all shadow-2xl ${showOverlay ? 'bg-amber-500 text-zinc-950 border border-amber-500/30' : 'bg-black/60 text-zinc-500'}`}><Layers size={24} /></button>
            
            {state === AppState.PLAYING && (
              <button 
                onClick={() => setIsEditMode(!isEditMode)} 
                className={`flex items-center gap-3 px-8 py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-2xl transition-all ${isEditMode ? 'bg-amber-500 text-zinc-950 scale-105' : 'bg-zinc-900 text-white border border-zinc-800'}`}
              >
                <Scissors size={18} /> {videoSrc ? 'Extend Cut' : 'Edit Scene'}
              </button>
            )}
          </div>
        </div>

        {isEditMode && state === AppState.PLAYING && (
          <div className="w-full max-w-6xl mt-10 animate-in slide-in-from-bottom-6 duration-700">
            <div className="bg-zinc-900 p-10 rounded-[3rem] border border-zinc-800 shadow-2xl flex flex-col gap-8">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4 text-zinc-500 font-black uppercase text-[12px] tracking-widest italic">
                  <Scissors size={18} className="text-amber-500" /> 
                  {videoSrc ? 'Sequence Extension' : 'Post-Production Override'}
                </div>
                <button onClick={() => setIsEditMode(false)} className="text-zinc-700 hover:text-white transition-colors"><X size={24}/></button>
              </div>
              <div className="flex gap-6">
                <input 
                  type="text" 
                  value={editPrompt} 
                  onChange={(e) => setEditPrompt(e.target.value)}
                  placeholder={videoSrc ? "Next movement? (e.g., 'Dissolves into lowrider smoke', 'Camera sweeps through chrome')" : "Visual tweak? (e.g., 'Heavy gold edges', 'East LA sunset lighting')"}
                  className="flex-1 bg-zinc-950 border border-zinc-800 rounded-3xl px-8 py-5 text-base focus:ring-4 focus:ring-amber-500/10 outline-none font-bold text-white shadow-inner placeholder:text-zinc-700"
                />
                <button onClick={startProcess} className="px-12 py-5 bg-amber-500 text-zinc-950 font-black rounded-3xl text-[12px] uppercase tracking-[0.2em] transition-all active:scale-95 shadow-[0_10px_30px_rgba(245,158,11,0.3)] hover:bg-amber-400">
                  {videoSrc ? 'Extend Seq' : 'Apply Fx'}
                </button>
              </div>
            </div>
          </div>
        )}

        {state === AppState.PLAYING && (
          <div className="w-full max-w-6xl mt-12 flex justify-between items-center gap-6">
            <button onClick={reset} className="flex items-center gap-4 px-10 py-5 text-zinc-500 hover:text-white font-black uppercase tracking-[0.3em] text-[10px] transition-all italic"><ArrowLeft size={20} /> New Production</button>
            
            <div className="flex items-center gap-6">
              <button 
                onClick={() => setShowHistory(!showHistory)} 
                className={`flex items-center gap-3 px-8 py-5 rounded-3xl font-black text-[10px] uppercase tracking-widest transition-all ${showHistory ? 'bg-amber-500 text-zinc-950 shadow-xl' : 'bg-zinc-900 text-zinc-500 hover:text-zinc-300 border border-zinc-800'}`}
              >
                <Database size={18} /> Production Vault ({history.length})
              </button>
              
               {imageSrc && !videoSrc && (
                <button 
                  onClick={() => { setVideoStartImage(imageSrc); setVideoMode('custom'); setShouldAnimate(true); const e = { preventDefault: () => {} } as any; startProcess(e); }}
                  className="px-10 py-5 bg-amber-500 text-zinc-950 font-black rounded-3xl shadow-2xl text-[10px] uppercase tracking-[0.3em] flex items-center gap-3 hover:scale-105 transition-all"
                >
                  <PlayCircle size={20} /> Animate Asset
                </button>
               )}
              <button onClick={() => { const a = document.createElement('a'); a.href = videoSrc || imageSrc!; a.download = `og_stilo_${Date.now()}.${videoSrc ? 'mp4' : 'png'}`; a.click(); }} className="px-12 py-5 bg-zinc-100 text-zinc-950 font-black rounded-3xl shadow-2xl text-[10px] uppercase tracking-[0.3em] flex items-center gap-3 hover:scale-105 transition-all"><DownloadCloud size={20} /> Export Files</button>
            </div>
          </div>
        )}

        {showHistory && (
          <div className="absolute inset-0 z-50 bg-zinc-950/90 backdrop-blur-xl p-6 lg:p-12 flex flex-col items-center animate-in fade-in zoom-in-95 duration-500">
            <div className="w-full max-w-7xl flex items-center justify-between mb-8 lg:mb-12">
               <div>
                 <h3 className="text-2xl lg:text-4xl font-black text-white italic uppercase tracking-tighter flex items-center gap-4">
                   <Database className="text-amber-500" size={24} lg:size={32} /> The Production Vault
                 </h3>
                 <p className="text-[8px] lg:text-[10px] font-black text-zinc-500 uppercase tracking-[0.4em] mt-2 italic">Archived Renders Database • Session History</p>
               </div>
               <button onClick={() => setShowHistory(false)} className="p-2 lg:p-4 bg-zinc-900 rounded-full text-zinc-500 hover:text-white transition-all"><X size={24} lg:size={32} /></button>
            </div>
            
            {history.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-zinc-700">
                <History size={64} className="mb-6 opacity-20" />
                <p className="text-xs font-black uppercase tracking-widest italic">No archived assets found</p>
              </div>
            ) : (
              <div className="w-full max-w-7xl grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 lg:gap-8 overflow-y-auto custom-scrollbar pr-2 lg:pr-4 pb-20">
                {history.map((item) => (
                  <div key={item.id} className="group relative bg-zinc-900 rounded-3xl overflow-hidden border border-zinc-800 hover:border-amber-500/50 transition-all shadow-xl hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)]">
                    <div className="aspect-video relative overflow-hidden bg-black">
                      {item.imageSrc && <img src={item.imageSrc} className="w-full h-full object-cover grayscale-[0.3] group-hover:grayscale-0 transition-all duration-700" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-80" />
                      <div className="absolute bottom-4 left-4 right-4">
                        <p className="text-[10px] font-black text-white uppercase tracking-widest truncate italic">{item.text}</p>
                        <p className="text-[8px] font-bold text-zinc-500 uppercase tracking-tighter truncate mt-0.5">{new Date(item.timestamp).toLocaleTimeString()}</p>
                      </div>
                      {item.videoSrc && (
                        <div className="absolute top-3 right-3 w-6 h-6 bg-amber-500 rounded-lg flex items-center justify-center shadow-lg">
                          <VideoIcon size={12} className="text-zinc-950" />
                        </div>
                      )}
                    </div>
                    <div className="p-4 flex gap-2">
                      <button 
                        onClick={() => recallProduction(item)} 
                        className="flex-1 py-3 bg-zinc-800 text-white rounded-xl text-[9px] font-black uppercase tracking-widest hover:bg-amber-500 hover:text-zinc-950 transition-all"
                      >
                        Recall Sequence
                      </button>
                      <button 
                        onClick={() => setHistory(prev => prev.filter(h => h.id !== item.id))}
                        title="Delete from Database"
                        className="p-3 bg-zinc-800 text-zinc-600 rounded-xl hover:bg-red-500/20 hover:text-red-500 transition-all"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <div className="mt-auto mb-12 flex items-center gap-3 px-8 py-4 bg-zinc-900/50 rounded-2xl border border-zinc-800 italic">
               <Database size={16} className="text-amber-500" />
               <span className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Database local. Assets persist until local cache cleared.</span>
            </div>
          </div>
        )}
      </div>
    );

    return (
      <div className="h-full overflow-y-auto custom-scrollbar p-4 lg:p-16 bg-zinc-950 relative">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between mb-8 lg:mb-16 gap-6">
          <div>
            <h2 className="text-4xl lg:text-6xl font-black tracking-tighter uppercase mb-3 italic">OG STILO Lab</h2>
            <div className="flex items-center gap-2">
               <div className="w-2 h-2 rounded-full bg-amber-500"></div>
               <p className="text-[10px] lg:text-[12px] font-black text-zinc-500 uppercase tracking-[0.4em]">Proprietary Chicano Motion Engine</p>
            </div>
          </div>
          <div className="w-full lg:w-auto flex items-center justify-between lg:justify-end gap-4 lg:gap-6">
             {history.length > 0 && (
               <button 
                 onClick={() => setShowHistory(true)} 
                 className="flex items-center gap-3 px-6 py-4 bg-zinc-900 rounded-2xl border border-zinc-800 text-zinc-500 hover:text-white transition-all animate-pulse shadow-lg"
               >
                 <Database size={18} className="text-amber-500" /> <span className="text-[10px] font-black uppercase tracking-widest">Vault ({history.length})</span>
               </button>
             )}
            <div className="flex gap-3 bg-zinc-900 p-2 rounded-3xl border border-zinc-800 shadow-2xl">
              <button type="button" onClick={() => { setShouldAnimate(true); setIsEditMode(false); }} className={`px-8 py-3.5 text-[10px] font-black rounded-2xl transition-all uppercase tracking-[0.3em] ${shouldAnimate && !isEditMode ? 'bg-amber-500 text-zinc-950 shadow-xl scale-105' : 'text-zinc-600'}`}>Cinematic</button>
              <button type="button" onClick={() => { setShouldAnimate(false); setIsEditMode(false); }} className={`px-8 py-3.5 text-[10px] font-black rounded-2xl transition-all uppercase tracking-[0.3em] ${!shouldAnimate && !isEditMode ? 'bg-amber-500 text-zinc-950 shadow-xl scale-105' : 'text-zinc-600'}`}>Static</button>
            </div>
          </div>
        </div>

        <form onSubmit={startProcess} className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-20">
          <div className="space-y-8 lg:space-y-16">
            {!isEditMode ? (
              <>
                <div className="space-y-4 lg:space-y-6">
                  <label className="text-[12px] font-black text-zinc-500 uppercase tracking-[0.3em] flex items-center gap-3"><Type size={16} className="text-amber-500"/> Master Script</label>
                  <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder="ENTER YOUR PHRASE..." className="w-full bg-zinc-900 border border-zinc-800 rounded-[1.5rem] lg:rounded-[2rem] px-6 py-4 lg:px-8 lg:py-6 text-xl lg:text-3xl font-black focus:ring-8 focus:ring-amber-500/5 outline-none transition-all text-white placeholder:text-zinc-800" required />
                  
                  <div className="space-y-4 pt-4 lg:pt-6">
                    <label className="text-[10px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-3 italic"><Sparkles size={14} className="text-amber-500" /> Material Overlay</label>
                    <div className="flex flex-wrap gap-3">
                      {TEXT_EFFECTS.map(fx => (
                        <button key={fx.id} type="button" onClick={() => setSelectedEffectId(selectedEffectId === fx.id ? null : fx.id)} className={`px-5 py-3 text-[10px] font-black rounded-xl border transition-all uppercase tracking-[0.2em] ${selectedEffectId === fx.id ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-xl' : 'bg-zinc-900 text-zinc-500 border-zinc-800 hover:border-zinc-700'}`}>{fx.label}</button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4 pt-6">
                    <label className="text-[10px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-3 italic"><Box size={14} className="text-amber-500" /> Structural Geometry</label>
                    <div className="flex flex-wrap gap-3">
                      {GEOMETRY_EFFECTS.map(g => (
                        <button key={g.id} type="button" onClick={() => setSelectedGeometryId(selectedGeometryId === g.id ? null : g.id)} className={`px-5 py-3 text-[10px] font-black rounded-xl border transition-all uppercase tracking-[0.2em] ${selectedGeometryId === g.id ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-xl' : 'bg-zinc-900 text-zinc-500 border-zinc-800 hover:border-zinc-700'}`}>{g.label}</button>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <label className="text-[12px] font-black text-zinc-500 uppercase tracking-[0.3em] flex items-center gap-3"><ImageIcon size={16} className="text-amber-500"/> Scene Direction</label>
                    <button type="button" onClick={() => setIsChatOpen(!isChatOpen)} className="text-[11px] font-black text-amber-500 uppercase flex items-center gap-2 px-4 py-2 bg-amber-500/10 rounded-2xl border border-amber-500/20 hover:scale-105 transition-all italic">
                      <MessageCircle size={14} /> Talk to "The General"
                    </button>
                  </div>
                  <textarea value={inputStyle} onChange={(e) => setInputStyle(e.target.value)} placeholder="Describe the street setting—Classic Impala, gold hydraulics, rain-slicked East LA alleys..." className="w-full bg-zinc-900 border border-zinc-800 rounded-[2rem] p-8 text-base h-56 outline-none font-bold text-white leading-relaxed resize-none shadow-inner placeholder:text-zinc-800" />
                </div>
              </>
            ) : (
              <div className="space-y-8">
                <label className="text-[12px] font-black text-zinc-500 uppercase tracking-[0.3em] flex items-center gap-3"><Scissors size={16} className="text-amber-500" /> Production Override Prompt</label>
                <textarea value={editPrompt} onChange={(e) => setEditPrompt(e.target.value)} placeholder="What's the tweak? (e.g. 'Turn the text to liquid gold', 'Add thick street smoke', 'Noir shadow reveal')" className="w-full bg-zinc-900 border border-zinc-800 rounded-[3rem] p-12 text-2xl font-black h-80 outline-none resize-none shadow-inner leading-tight text-white italic placeholder:text-zinc-800" />
              </div>
            )}
            <div className="space-y-6">
              <label className="text-[12px] font-black text-zinc-500 uppercase tracking-[0.3em]">Cultura References</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                <button type="button" title="Person Reference" onClick={() => personInputRef.current?.click()} className={`aspect-square border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center gap-2 transition-all group ${personImage ? 'border-amber-500 bg-amber-500/5 shadow-2xl scale-105' : 'border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900'}`}>
                  {personImage ? <img src={personImage} className="w-full h-full object-cover rounded-[1.8rem]" /> : <><UserCircle size={28} className="text-zinc-700 group-hover:text-amber-500 transition-colors" /><span className="text-[9px] font-black uppercase tracking-tighter text-zinc-600">Persona</span></>}
                </button>
                <input type="file" ref={personInputRef} onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPersonImage(await fileToBase64(f)); }} accept="image/*" className="sr-only" />
                
                <button type="button" title="Mood Source" onClick={() => styleInputRef.current?.click()} className={`aspect-square border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center gap-2 transition-all group ${referenceImage ? 'border-amber-500 bg-amber-500/5 shadow-2xl scale-105' : 'border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900'}`}>
                  {referenceImage ? <img src={referenceImage} className="w-full h-full object-cover rounded-[1.8rem]" /> : <><ImageIcon size={28} className="text-zinc-700 group-hover:text-amber-500 transition-colors" /><span className="text-[9px] font-black uppercase tracking-tighter text-zinc-600">Mood Plate</span></>}
                </button>
                <input type="file" ref={styleInputRef} onChange={async (e) => { const f = e.target.files?.[0]; if (f) setReferenceImage(await fileToBase64(f)); }} accept="image/*" className="sr-only" />
                
                <button type="button" title="Start Frame for Video" onClick={() => startFrameInputRef.current?.click()} className={`aspect-square border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center gap-2 transition-all group ${videoStartImage ? 'border-amber-500 bg-amber-500/5 shadow-2xl scale-105' : 'border-zinc-800 hover:border-zinc-600 hover:bg-zinc-900'}`}>
                  {videoStartImage ? <img src={videoStartImage} className="w-full h-full object-cover rounded-[1.8rem]" /> : <><ImagePlus size={28} className="text-zinc-700 group-hover:text-amber-500 transition-colors" /><span className="text-[9px] font-black uppercase tracking-tighter text-zinc-600">Start Frame</span></>}
                </button>
                <input type="file" ref={startFrameInputRef} onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const b64 = await fileToBase64(f); setVideoStartImage(b64); setVideoMode('custom'); } }} accept="image/*" className="sr-only" />

                <button type="button" title="Logo Overlay" onClick={() => logoInputRef.current?.click()} className="aspect-square border-2 border-dashed border-zinc-800 rounded-[2rem] flex flex-col items-center justify-center gap-2 hover:bg-zinc-900 transition-all group">
                  {logoImage ? <img src={logoImage} className="w-full h-full object-contain p-6" /> : <><Stamp size={28} className="text-zinc-700 group-hover:text-amber-500 transition-colors" /><span className="text-[9px] font-black uppercase tracking-tighter text-zinc-600">Crest</span></>}
                </button>
                <input type="file" ref={logoInputRef} onChange={async (e) => { const f = e.target.files?.[0]; if (f) setLogoImage(await fileToBase64(f)); }} accept="image/*" className="sr-only" />
                
                <button type="button" title="Custom Font" onClick={() => fontInputRef.current?.click()} className="aspect-square border-2 border-dashed border-zinc-800 rounded-[2rem] flex flex-col items-center justify-center gap-2 hover:bg-zinc-900 transition-all group">
                  {fontSample ? <img src={fontSample} className="max-w-[80%] max-h-[80%] object-contain" /> : <><CaseSensitive size={28} className="text-zinc-700 group-hover:text-amber-500 transition-colors" /><span className="text-[9px] font-black uppercase tracking-tighter text-zinc-600">Font</span></>}
                </button>
                <input type="file" ref={fontInputRef} onChange={async (e) => { const f = e.target.files?.[0]; if (f) setFontSample(await renderFontSample(f, inputText || "ESTILO")); }} accept=".ttf,.otf,.woff" className="sr-only" />
              </div>
            </div>
          </div>
          <div className="space-y-16">
            <div className="bg-zinc-900 p-12 rounded-[3rem] border border-zinc-800 shadow-inner space-y-12">
              <h3 className="text-[12px] font-black uppercase tracking-[0.4em] flex items-center gap-4 text-zinc-500 italic"><Settings2 size={20} /> Production Spec</h3>
              <div className="space-y-10">
                <div className="space-y-6">
                  <label className="text-[11px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-3"><Monitor size={16}/> Resolution & Frame</label>
                  <div className="grid grid-cols-5 gap-3">{ASPECT_RATIOS.map(r => (<button key={r} type="button" onClick={() => setAspectRatio(r)} className={`py-3 text-[10px] font-black rounded-xl border uppercase transition-all ${aspectRatio === r ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-lg scale-105' : 'bg-zinc-950 text-zinc-600 border-zinc-800 hover:border-zinc-700'}`}>{r}</button>))}</div>
                  <div className="flex gap-3 pt-4">{IMAGE_SIZES.map(s => (<button key={s} type="button" onClick={() => setImageSize(s)} className={`flex-1 py-5 text-[11px] font-black rounded-2xl border uppercase transition-all ${imageSize === s ? 'bg-zinc-100 text-zinc-950 border-white shadow-xl scale-105' : 'bg-zinc-950 text-zinc-600 border-zinc-800'}`}>{s} Master</button>))}</div>
                </div>
                {!isEditMode && shouldAnimate && (
                  <div className="space-y-6">
                    <label className="text-[11px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-3"><Clapperboard size={16}/> Motion Dynamics</label>
                    <div className="grid grid-cols-2 gap-4">
                      <button type="button" onClick={() => setVideoMode('reveal')} className={`p-6 text-left rounded-3xl border transition-all ${videoMode === 'reveal' ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-xl scale-105' : 'bg-zinc-950 text-zinc-600 border-zinc-800'}`}><div className="text-[11px] font-black uppercase mb-1">Stealth Reveal</div><div className="text-[10px] opacity-70">Emerging from shadows</div></button>
                      <button type="button" onClick={() => setVideoMode('evolve')} className={`p-6 text-left rounded-3xl border transition-all ${videoMode === 'evolve' ? 'bg-amber-500 text-zinc-950 border-amber-500 shadow-xl scale-105' : 'bg-zinc-950 text-zinc-600 border-zinc-800'}`}><div className="text-[11px] font-black uppercase mb-1">Dynamic Flow</div><div className="text-[10px] opacity-70">Kinetic street motion</div></button>
                    </div>
                  </div>
                )}
                <div className="space-y-6">
                  <label className="text-[11px] font-black text-zinc-600 uppercase tracking-widest flex items-center gap-3"><Music size={16}/> Audio Atmos</label>
                  <div className="grid grid-cols-2 gap-4">
                    {SOUNDSCAPES.map(s => (<button key={s.id} type="button" onClick={() => setSelectedSound(s.id)} className={`py-5 text-[10px] font-black rounded-2xl border uppercase transition-all ${selectedSound === s.id ? 'bg-zinc-100 text-zinc-950 border-white shadow-xl scale-105' : 'bg-zinc-950 text-zinc-600 border-zinc-800'}`}>{s.label}</button>))}
                    <button type="button" onClick={() => customSoundRef.current?.click()} className={`py-5 text-[10px] font-black rounded-2xl border uppercase flex items-center justify-center gap-3 transition-all ${selectedSound === 'custom' ? 'bg-zinc-100 text-zinc-950 border-white shadow-xl scale-105' : 'bg-zinc-950 text-zinc-600 border-zinc-800'}`}><Upload size={16} /> {customSoundUrl ? 'Attached' : 'Upload Audio'}</button>
                    <input type="file" ref={customSoundRef} onChange={(e) => { const f = e.target.files?.[0]; if (f) { setCustomSoundUrl(URL.createObjectURL(f)); setSelectedSound('custom'); } }} accept="audio/*" className="sr-only" />
                  </div>
                </div>
              </div>
            </div>
            <button type="submit" disabled={!inputText.trim() && !isEditMode} className="w-full py-6 lg:py-10 bg-amber-500 text-zinc-950 font-black rounded-[2rem] lg:rounded-[3rem] shadow-[0_30px_60px_rgba(245,158,11,0.4)] flex items-center justify-center gap-4 lg:gap-6 text-xl lg:text-3xl uppercase tracking-[0.3em] transition-all active:scale-95 hover:bg-amber-400 italic disabled:opacity-50">
              {isEditMode ? <Scissors size={24} className="lg:w-10 lg:h-10" /> : shouldAnimate ? <Clapperboard size={24} className="lg:w-10 lg:h-10" /> : <ImageIcon size={24} className="lg:w-10 lg:h-10" />}
              {isEditMode ? 'Commit Cut' : shouldAnimate ? 'Start Action' : 'Render Frame'}
            </button>
          </div>
        </form>

        <div className={`fixed right-4 bottom-4 lg:right-12 lg:bottom-12 z-[60] flex flex-col transition-all duration-700 ${isChatOpen ? 'w-[calc(100vw-2rem)] h-[80vh] sm:w-[450px] sm:h-[650px]' : 'w-16 h-16 lg:w-20 lg:h-20'}`}>
          {!isChatOpen ? (
            <button 
              onClick={() => setIsChatOpen(true)}
              className="w-full h-full bg-amber-500 text-zinc-950 rounded-[2rem] lg:rounded-[2.5rem] shadow-[0_20px_50px_rgba(245,158,11,0.5)] flex items-center justify-center hover:scale-110 transition-all active:scale-95 border-4 border-black group"
            >
              <MessageCircle size={24} className="group-hover:rotate-12 transition-transform lg:w-9 lg:h-9" />
            </button>
          ) : (
            <div className="w-full h-full bg-zinc-900 rounded-[3rem] shadow-[0_60px_120px_rgba(0,0,0,0.9)] flex flex-col border border-zinc-800 overflow-hidden animate-in zoom-in duration-500">
              <div className="bg-black p-8 flex items-center justify-between border-b border-zinc-800">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-amber-500 rounded-2xl flex items-center justify-center shadow-2xl rotate-3"><Sparkles size={24} className="text-zinc-950" /></div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-[0.2em] italic">The General</h3>
                    <p className="text-[9px] font-black text-zinc-600 uppercase tracking-widest">OG STILO Creative Lead</p>
                  </div>
                </div>
                <button onClick={() => setIsChatOpen(false)} className="text-zinc-700 hover:text-white transition-colors p-2"><X size={28}/></button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar bg-zinc-900/50">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] px-6 py-4 rounded-[1.8rem] text-[14px] font-bold leading-relaxed shadow-xl ${msg.role === 'user' ? 'bg-zinc-800 text-white' : 'bg-amber-500 text-zinc-950 italic border border-amber-400'}`}>
                      {msg.text}
                    </div>
                    {msg.role === 'model' && idx !== 0 && (
                      <button 
                        onClick={() => applyChatPrompt(msg.text)}
                        className="mt-3 flex items-center gap-2 text-[10px] font-black uppercase text-amber-500 hover:text-amber-400 hover:underline px-3 transition-all italic"
                      >
                        <Check size={14} /> Incorporate Design
                      </button>
                    )}
                  </div>
                ))}
                {isChatLoading && (
                  <div className="flex items-center gap-3 text-zinc-700 italic text-[12px] px-3 font-black uppercase tracking-widest">
                    <Loader2 size={16} className="animate-spin text-amber-500" /> Plotting sequence...
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChatSubmit} className="p-8 border-t border-zinc-800 bg-black flex gap-4">
                <input 
                  type="text" 
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Need a sequence idea? Ask..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl px-6 py-4 text-sm focus:ring-4 focus:ring-amber-500/10 outline-none font-bold text-white placeholder:text-zinc-700 shadow-inner"
                />
                <button 
                  type="submit" 
                  disabled={!chatInput.trim() || isChatLoading}
                  className="p-4 bg-amber-500 text-zinc-950 rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-2xl disabled:opacity-50"
                >
                  <Send size={20} />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    );
  };

  const isFlip = viewMode === 'create';

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 font-sans transition-all duration-1000 selection:bg-amber-500 selection:text-zinc-950 overflow-hidden">
      <div className="flex-1 flex items-center justify-center p-4 lg:p-8 overflow-hidden relative">
        <div className={`transition-all duration-1000 w-full flex flex-col lg:flex-row items-center justify-center ${isFlip ? 'max-w-7xl' : 'max-w-7xl gap-8 lg:gap-20'}`}>
          <div className={`flex flex-col justify-center space-y-8 lg:space-y-16 transition-all duration-1000 ${isFlip ? 'max-h-0 opacity-0 -translate-y-48 lg:w-0 hidden lg:flex' : 'max-h-[1200px] opacity-100 lg:w-5/12'}`}>
            <div className="w-full lg:w-[600px]">
              <div className="space-y-6 lg:space-y-12 text-center lg:text-left">
                <div className="font-black text-2xl lg:text-3xl tracking-tighter flex items-center justify-center lg:justify-start gap-4 lg:gap-6 uppercase">
                    <div className="w-12 h-12 lg:w-16 lg:h-16 bg-amber-500 rounded-2xl lg:rounded-3xl flex items-center justify-center shadow-[0_20px_40px_rgba(245,158,11,0.4)] rotate-6 hover:rotate-0 transition-all">
                        <span className="text-zinc-950 text-xl lg:text-2xl font-serif italic">OG</span>
                    </div>
                    <span className="italic text-white">STILO MOTION</span>
                </div>
                <h1 className="text-6xl lg:text-[14rem] font-black text-white tracking-tighter leading-[0.8] lg:leading-[0.65] italic animate-hydraulics">OG STILO<br/><span className="text-zinc-800">NOIR</span></h1>
                <p className="text-lg lg:text-2xl text-zinc-500 font-medium leading-relaxed max-w-md mx-auto lg:mx-0 italic">Next-gen Chicano motion engine. High-res street cinematic renders powered by Gemini.</p>
              </div>
              <div className="pt-10 lg:pt-20 flex justify-center lg:justify-start">
                <button onClick={() => setViewMode('create')} className="px-12 py-6 lg:px-20 lg:py-10 bg-amber-500 text-zinc-950 text-2xl lg:text-4xl font-black rounded-[2rem] lg:rounded-[3rem] hover:scale-105 transition-all shadow-[0_30px_60px_rgba(245,158,11,0.4)] lg:shadow-[0_50px_100px_rgba(245,158,11,0.4)] uppercase tracking-[0.2em] flex items-center gap-4 lg:gap-8 active:scale-95 group italic">
                    <Wand2 size={32} className="group-hover:rotate-12 transition-transform lg:w-12 lg:h-12"/> Enter Lab
                </button>
              </div>
            </div>
          </div>
          <div className={`relative [perspective:5000px] transition-all duration-1000 ${isFlip ? 'w-full h-[90vh] lg:h-[96vh]' : 'w-full lg:w-7/12 h-[500px] lg:h-[850px] mt-8 lg:mt-0'}`}>
             <div className={`relative w-full h-full transition-all duration-1000 [transform-style:preserve-3d] rounded-[5rem] ${isFlip ? '[transform:rotateY(180deg)]' : ''}`}>
                <div className="absolute inset-0 w-full h-full [backface-visibility:hidden] bg-black rounded-[5rem] overflow-hidden border border-zinc-900 shadow-[0_50px_150px_rgba(0,0,0,1)]">
                   <HeroCarousel forceMute={isFlip} onTryExample={handleTryExample} />
                </div>
                <div className="absolute inset-0 w-full h-full [backface-visibility:hidden] [transform:rotateY(180deg)] bg-zinc-950 rounded-[5rem] overflow-hidden border border-zinc-900 shadow-[0_50px_150px_rgba(0,0,0,1)]">
                   <button onClick={() => { setViewMode('gallery'); setIsEditMode(false); setIsChatOpen(false); }} className="absolute top-4 right-4 lg:top-12 lg:right-12 z-50 p-3 lg:p-5 bg-zinc-900 rounded-full hover:bg-zinc-800 text-zinc-500 transition-all shadow-2xl active:scale-90 border border-zinc-800"><X size={24} className="lg:w-8 lg:h-8" /></button>
                   {renderContent()}
                </div>
             </div>
          </div>
        </div>
      </div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200%] h-[200%] bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.05)_0%,transparent_50%)] pointer-events-none -z-10"></div>
    </div>
  );
};

export default App;
