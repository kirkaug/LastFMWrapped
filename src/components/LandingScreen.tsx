import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  FileAudio,
  Globe,
  Headphones,
  KeyRound,
  Play,
  Radio,
  Server,
  Sparkles,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import {
  getServiceProviderMeta,
  SERVICE_PROVIDERS,
  TIMEFRAME_OPTIONS,
  type ServiceProviderId,
  type TimeframeOption,
} from '../types/wrapped';

export interface StartLivePayload {
  service: ServiceProviderId;
  username: string;
  apiKey: string;
  customEndpoint: string;
  files: File[];
  timeframe: TimeframeOption;
}

interface LandingScreenProps {
  selectedService: ServiceProviderId;
  onSelectService: (service: ServiceProviderId) => void;
  savedUsernames: Record<ServiceProviderId, string>;
  initialApiKey: string;
  initialGnuFmUrl: string;
  hasEnvApiKey: boolean;
  selectedTimeframe: TimeframeOption;
  onSelectTimeframe: (tf: TimeframeOption) => void;
  onStartLive: (payload: StartLivePayload) => void;
  onStartDemo: (timeframe: TimeframeOption) => void;
  error?: string | null;
}

function ServiceIcon({ id, className }: { id: ServiceProviderId; className?: string }) {
  switch (id) {
    case 'lastfm':
      return <Radio className={className} />;
    case 'listenbrainz':
      return <Headphones className={className} />;
    case 'librefm':
      return <Globe className={className} />;
    case 'gnufm':
      return <Server className={className} />;
    case 'local':
      return <Upload className={className} />;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function LandingScreen({
  selectedService,
  onSelectService,
  savedUsernames,
  initialApiKey,
  initialGnuFmUrl,
  hasEnvApiKey,
  selectedTimeframe,
  onSelectTimeframe,
  onStartLive,
  onStartDemo,
  error,
}: LandingScreenProps) {
  const [username, setUsername] = useState(savedUsernames[selectedService] ?? '');
  const [apiKey, setApiKey] = useState(initialApiKey);
  const [gnuFmApiKey, setGnuFmApiKey] = useState('');
  const [gnuFmUrl, setGnuFmUrl] = useState(initialGnuFmUrl);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(!hasEnvApiKey && !initialApiKey);
  const [showOptionalGnuKey, setShowOptionalGnuKey] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeMeta = getServiceProviderMeta(selectedService);

  useEffect(() => {
    setUsername(savedUsernames[selectedService] ?? '');
  }, [selectedService, savedUsernames]);

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    const incoming = Array.from(fileList);
    setSelectedFiles((prev) => {
      const map = new Map(prev.map((f) => [`${f.name}:${f.size}`, f]));
      for (const f of incoming) {
        map.set(`${f.name}:${f.size}`, f);
      }
      return Array.from(map.values());
    });
  };

  const removeFile = (target: File) => {
    setSelectedFiles((prev) =>
      prev.filter((f) => !(f.name === target.name && f.size === target.size))
    );
  };

  const canSubmit =
    selectedService === 'local'
      ? selectedFiles.length > 0
      : selectedService === 'gnufm'
        ? Boolean(username.trim() && gnuFmUrl.trim())
        : Boolean(username.trim());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (selectedService === 'lastfm' && !apiKey.trim() && !hasEnvApiKey) {
      setShowKeyInput(true);
      return;
    }

    onStartLive({
      service: selectedService,
      username: username.trim(),
      apiKey: selectedService === 'lastfm' ? apiKey.trim() : gnuFmApiKey.trim(),
      customEndpoint: gnuFmUrl.trim(),
      files: selectedFiles,
      timeframe: selectedTimeframe,
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#09090b] text-white flex flex-col justify-between">
      {/* Kinetic Ambient Background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-32 w-[520px] h-[520px] rounded-full bg-[#ccff00]/18 blur-[130px] animate-aura" />
        <div className="absolute top-1/3 -right-32 w-[480px] h-[480px] rounded-full bg-[#ff4d8d]/20 blur-[140px] animate-aura-slow" />
        <div className="absolute -bottom-32 left-1/3 w-[520px] h-[520px] rounded-full bg-[#7b2cbf]/25 blur-[140px] animate-aura" />
        <div className="absolute inset-0 bg-grain opacity-40" />
      </div>

      {/* Top Nav */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 pt-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#ccff00] text-black flex items-center justify-center font-display font-black text-lg shadow-[0_0_24px_rgba(204,255,0,0.45)]">
            W
          </div>
          <div>
            <span className="font-display font-extrabold tracking-tight text-lg">
              {activeMeta.cardTitle} <span className="text-[#ccff00]">Wrapped</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStartDemo(selectedTimeframe)}
          className="group inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold tracking-wide transition cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#ccff00]" />
          <span>Instant Demo</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      </header>

      {/* Hero + Form */}
      <main className="relative z-10 w-full max-w-6xl mx-auto px-6 py-6 md:py-8 grid md:grid-cols-12 gap-8 md:gap-10 items-center">
        {/* Left Editorial Hero */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="md:col-span-6 space-y-5"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ccff00]/12 border border-[#ccff00]/30 text-[#ccff00] text-xs font-mono uppercase tracking-wider">
            <Volume2 className="w-3.5 h-3.5" />
            <span>Last.fm • ListenBrainz • Libre.fm • GNU FM • Local</span>
          </div>

          <h1 className="font-display font-extrabold text-5xl sm:text-6xl lg:text-[4.25rem] leading-[0.96] tracking-tight">
            Your listening,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#ccff00] via-[#00f5d4] to-[#ff4d8d]">
              rewound
            </span>{' '}
            in technicolor.
          </h1>

          <p className="text-zinc-300 text-base sm:text-lg max-w-xl leading-relaxed">
            Turn any Last.fm, ListenBrainz, Libre.fm, or GNU FM profile—or your own Spotify &amp;
            scrobble exports—into an interactive audiovisual story with 30s previews, streaks,
            Audio Aura, and downloadable HD posters.
          </p>

          {/* Feature Highlights */}
          <div className="grid grid-cols-3 gap-3 pt-2 max-w-lg">
            {[
              { label: 'Data Sources', val: '5', accent: 'text-[#ccff00]' },
              { label: 'Audio Previews', val: '30s', accent: 'text-[#00f5d4]' },
              { label: 'Export Card', val: 'HD PNG', accent: 'text-[#ff4d8d]' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 backdrop-blur-sm"
              >
                <div className={`font-display font-extrabold text-xl ${item.accent}`}>
                  {item.val}
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">{item.label}</div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Right Interactive Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08 }}
          className="md:col-span-6"
        >
          <div className="relative rounded-[28px] bg-zinc-950/85 border border-white/12 p-5 sm:p-7 shadow-2xl backdrop-blur-xl">
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Service Selector */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                    Music Service
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400 truncate max-w-[65%]">
                    {activeMeta.name}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {SERVICE_PROVIDERS.map((svc) => {
                    const active = svc.id === selectedService;
                    return (
                      <button
                        key={svc.id}
                        type="button"
                        onClick={() => onSelectService(svc.id)}
                        className={`flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl text-[11px] font-bold tracking-tight transition cursor-pointer border ${
                          active
                            ? 'bg-[#ccff00] text-black border-[#ccff00] shadow-[0_0_20px_rgba(204,255,0,0.28)]'
                            : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/[0.09] hover:text-white'
                        }`}
                      >
                        <ServiceIcon id={svc.id} className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-full">{svc.shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom GNU FM Endpoint Input */}
              {selectedService === 'gnufm' && (
                <div>
                  <label
                    htmlFor="gnufm-url"
                    className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2"
                  >
                    GNU FM / AudioScrobbler 2.0 URL
                  </label>
                  <div className="relative">
                    <Server className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="gnufm-url"
                      type="text"
                      value={gnuFmUrl}
                      onChange={(e) => setGnuFmUrl(e.target.value)}
                      placeholder="https://your-server.example/2.0/"
                      autoComplete="off"
                      className="w-full rounded-2xl bg-white/[0.06] border border-white/12 pl-11 pr-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#c77dff] focus:ring-2 focus:ring-[#c77dff]/25 transition font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Local File Dropzone */}
              {selectedService === 'local' ? (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1.5">
                        <FileAudio className="w-3.5 h-3.5" />
                        History Export Files
                      </span>
                      <span className="text-[11px] text-zinc-400">JSON • JSONL • CSV</span>
                    </div>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        handleFilesAdded(e.dataTransfer.files);
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      className={`rounded-2xl border-2 border-dashed p-5 text-center transition cursor-pointer ${
                        isDragging
                          ? 'border-[#ccff00] bg-[#ccff00]/10'
                          : 'border-white/15 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".json,.jsonl,.csv,.txt"
                        onChange={(e) => {
                          handleFilesAdded(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <Upload className="w-6 h-6 mx-auto mb-2 text-[#ff4d8d]" />
                      <p className="text-sm font-semibold text-white">
                        Drop files here or click to browse
                      </p>
                      <p className="text-xs text-zinc-400 mt-1">
                        Spotify Extended History JSON, ListenBrainz JSON/JSONL, or Last.fm CSV
                      </p>
                    </div>

                    {selectedFiles.length > 0 && (
                      <div className="mt-2.5 max-h-28 overflow-y-auto space-y-1.5 pr-0.5">
                        {selectedFiles.map((file) => (
                          <div
                            key={`${file.name}:${file.size}`}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.05] border border-white/10 px-3 py-1.5 text-xs"
                          >
                            <span className="truncate text-zinc-200 font-mono">{file.name}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] font-mono text-zinc-400">
                                {formatBytes(file.size)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeFile(file);
                                }}
                                aria-label={`Remove ${file.name}`}
                                className="text-zinc-400 hover:text-white cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Optional Display Name for Local Import */}
                  <div>
                    <label
                      htmlFor="local-display-name"
                      className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1.5"
                    >
                      Display Name <span className="text-zinc-500">(Optional)</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
                      <input
                        id="local-display-name"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={activeMeta.placeholderUser}
                        autoComplete="off"
                        className="w-full rounded-2xl bg-white/[0.06] border border-white/12 pl-11 pr-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#ff4d8d] focus:ring-2 focus:ring-[#ff4d8d]/25 transition"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* Username input for remote services */
                <div>
                  <label
                    htmlFor="service-username"
                    className="block text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2"
                  >
                    {activeMeta.name} Username
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                      id="service-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={activeMeta.placeholderUser}
                      autoComplete="off"
                      className="w-full rounded-2xl bg-white/[0.06] border border-white/12 pl-11 pr-4 py-3.5 text-white placeholder-zinc-500 focus:outline-none focus:border-[#ccff00] focus:ring-2 focus:ring-[#ccff00]/25 transition"
                    />
                  </div>
                </div>
              )}

              {/* Timeframe Picker */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Timeframe
                  </span>
                  <span className="text-xs text-zinc-400">{selectedTimeframe.description}</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {TIMEFRAME_OPTIONS.map((tf) => {
                    const isSelected = tf.id === selectedTimeframe.id;
                    return (
                      <button
                        key={tf.id}
                        type="button"
                        onClick={() => onSelectTimeframe(tf)}
                        className={`px-2.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition cursor-pointer border ${
                          isSelected
                            ? 'bg-[#ccff00] text-black border-[#ccff00] shadow-[0_0_20px_rgba(204,255,0,0.3)]'
                            : 'bg-white/[0.04] text-zinc-300 border-white/10 hover:bg-white/[0.09] hover:text-white'
                        }`}
                      >
                        {tf.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Service Auth / Status Section */}
              {selectedService === 'lastfm' ? (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="lastfm-apikey"
                      className="text-xs font-mono uppercase tracking-wider text-zinc-400 inline-flex items-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Last.fm API Key
                      {hasEnvApiKey && (
                        <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
                          ENV READY
                        </span>
                      )}
                    </label>
                    {!showKeyInput && (
                      <button
                        type="button"
                        onClick={() => setShowKeyInput(true)}
                        className="text-xs text-zinc-400 hover:text-white underline cursor-pointer"
                      >
                        {apiKey ? 'Change saved key' : 'Enter custom key'}
                      </button>
                    )}
                  </div>

                  {showKeyInput ? (
                    <div className="space-y-2">
                      <input
                        id="lastfm-apikey"
                        type="password"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="Paste your 32-character Last.fm API key"
                        className="w-full rounded-2xl bg-white/[0.06] border border-white/12 px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#00f5d4] focus:ring-2 focus:ring-[#00f5d4]/25 transition font-mono"
                      />
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Stored locally in your browser only.</span>
                        <a
                          href="https://www.last.fm/api/account/create"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#00f5d4] hover:underline"
                        >
                          Get API key <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-white/[0.03] border border-white/8 px-3.5 py-2.5 text-xs text-zinc-400 flex items-center justify-between">
                      <span>
                        {hasEnvApiKey
                          ? 'Using pre-configured environment API key'
                          : 'Using saved Last.fm API key from browser'}
                      </span>
                      <span className="font-mono text-emerald-400">● Connected</span>
                    </div>
                  )}
                </div>
              ) : selectedService === 'gnufm' ? (
                <div className="space-y-2">
                  <div className="rounded-xl bg-white/[0.03] border border-white/8 px-3.5 py-2.5 text-xs text-zinc-400 flex items-center justify-between gap-2">
                    <span className="truncate">{activeMeta.helperBadge}</span>
                    <button
                      type="button"
                      onClick={() => setShowOptionalGnuKey((v) => !v)}
                      className="text-xs text-[#c77dff] hover:underline shrink-0 cursor-pointer"
                    >
                      {showOptionalGnuKey ? 'Hide API key' : '+ Optional key'}
                    </button>
                  </div>
                  {showOptionalGnuKey && (
                    <input
                      type="password"
                      value={gnuFmApiKey}
                      onChange={(e) => setGnuFmApiKey(e.target.value)}
                      placeholder="Optional API key (leave blank if server doesn't require one)"
                      className="w-full rounded-2xl bg-white/[0.06] border border-white/12 px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#c77dff] transition font-mono"
                    />
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-white/[0.03] border border-white/8 px-3.5 py-2.5 text-xs text-zinc-300 flex items-center justify-between gap-2">
                  <span className="truncate">{activeMeta.helperBadge}</span>
                  <span className="font-mono text-emerald-400 shrink-0">● Ready</span>
                </div>
              )}

              {/* Error Banner */}
              {error && (
                <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-sm text-rose-200">
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#ccff00] hover:bg-[#d9ff3b] disabled:opacity-45 disabled:cursor-not-allowed text-black font-display font-extrabold text-base px-6 py-4 transition shadow-[0_0_28px_rgba(204,255,0,0.35)] cursor-pointer"
                >
                  <span>Unwrap {selectedTimeframe.shortLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onStartDemo(selectedTimeframe)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white font-display font-bold text-sm px-5 py-4 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current text-[#ff4d8d]" />
                  <span>Preview Demo</span>
                </button>
              </div>
            </form>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 pb-6 pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>
          Pure client-side SPA • Supports Last.fm, ListenBrainz, Libre.fm, GNU FM &amp; Local Exports
        </span>
        <span>Tip: Use Arrow keys or tap edges to navigate slides</span>
      </footer>
    </div>
  );
}
