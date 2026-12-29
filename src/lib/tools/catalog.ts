/**
 * Catálogo da seção Tools.
 *
 * Cada ferramenta pertence a uma categoria (YouTube, Edição de vídeo,
 * Instagram…) e declara em quais sistemas roda. A busca do hub é genérica:
 * "instagram" acha a categoria e tudo que está dentro dela, "legenda" acha
 * ferramentas de qualquer categoria. Para isso cada entrada carrega uma
 * lista de palavras-chave em português e inglês além do nome traduzido.
 *
 * Nome e descrição ficam no i18n (`tools.categories.<id>.*` e
 * `tools.catalog.<id>.*`); aqui só vive o que não muda com o idioma.
 */

export type OsName = "windows" | "macos" | "linux";
export const ALL_OS: OsName[] = ["windows", "macos", "linux"];

export type ToolStatus = "ready" | "beta" | "soon";

/** Filtro de plataforma do hub. `cross` = roda nos três sistemas. */
export type PlatformFilter = "all" | "cross" | OsName;

export type ToolCategory = {
  id: string;
  keywords: string[];
  order: number;
};

export type ToolEntry = {
  id: string;
  category: string;
  keywords: string[];
  platforms: OsName[];
  status: ToolStatus;
  /**
   * Para onde o tile leva. Ferramentas que já existem em outra parte do app
   * apontam para a rota delas; as que rodam dentro do Tools apontam para
   * `/tools/<categoria>/<id>` e o runner decide o que montar.
   */
  href?: string;
  /**
   * Qual componente a página da ferramenta monta. Os `yt-*` vêm do painel de
   * downloads; o resto é uma chave do mapa RUNNERS em
   * `routes/tools/[category]/[tool]/+page.svelte`.
   */
  runner?: string;
};

export const CATEGORIES: ToolCategory[] = [
  { id: "youtube", order: 10, keywords: ["youtube", "yt", "video", "vídeo", "canal", "channel"] },
  { id: "video", order: 20, keywords: ["video", "vídeo", "edicao", "edição", "editor", "editar", "capcut", "cortar", "timeline", "render"] },
  { id: "audio", order: 22, keywords: ["audio", "áudio", "som", "sound", "volume", "loudness", "lufs", "normalizar", "normalize", "ruido", "ruído", "noise", "podcast", "microfone", "mic"] },
  { id: "instagram", order: 30, keywords: ["instagram", "insta", "ig", "seguidores", "followers", "reels", "stories", "unfollow", "baixar", "download"] },
  { id: "x", order: 32, keywords: ["x", "twitter", "tweet", "post", "thread", "grok", "xai", "bookmarks", "favoritos", "seguidores", "followers", "unfollow", "arquivo", "archive"] },
  { id: "pinterest", order: 35, keywords: ["pinterest", "pin", "pins", "board", "boards", "secao", "seção", "section", "moodboard", "inspiracao", "inspiração", "ideias", "ideas"] },
  { id: "spotify", order: 40, keywords: ["spotify", "spicetify", "musica", "música", "music", "tema", "theme", "playlist"] },
  { id: "pdf", order: 50, keywords: ["pdf", "documento", "document", "pagina", "página", "page", "juntar", "merge"] },
  { id: "system", order: 60, keywords: ["sistema", "system", "limpeza", "limpar", "clean", "cleaner", "cache", "disco", "disk", "pc", "windows", "otimizar", "optimize"] },
  { id: "automation", order: 70, keywords: ["automacao", "automação", "automation", "clique", "click", "macro", "bot"] },
  { id: "ai", order: 80, keywords: ["ia", "ai", "inteligencia artificial", "chave", "key", "api", "openai", "claude", "chatgpt", "modelo", "model", "llm", "ollama", "custo", "cost"] },
  { id: "ctf", order: 85, keywords: ["ctf", "seguranca", "segurança", "security", "hash", "md5", "sha", "cifra", "cipher", "criptografia", "crypto", "base64", "xor", "morse", "forense", "forensics", "magic bytes", "entropia", "entropy", "strings"] },
  { id: "speech", order: 15, keywords: ["voz", "voice", "fala", "speech", "transcrever", "transcribe", "whisper", "legenda", "subtitle", "tts", "dublagem", "dub", "traduzir", "translate"] },
  { id: "documents", order: 55, keywords: ["documento", "document", "slides", "slideshare", "calameo", "scribd", "google docs", "apresentacao", "apresentação", "galeria", "gallery", "imagens", "images"] },
  { id: "images", order: 57, keywords: ["imagem", "image", "imagens", "foto", "photo", "upscale", "redimensionar", "resize", "ocr"] },
  { id: "files", order: 62, keywords: ["arquivo", "arquivos", "file", "files", "duplicado", "duplicate", "renomear", "rename", "buscar", "search", "pasta", "folder"] },
  { id: "downloads", order: 65, keywords: ["download", "baixar", "aria2", "acelerado", "hls", "dash", "m3u8", "mpd", "manifesto", "manifest"] },
  { id: "phone", order: 75, keywords: ["celular", "phone", "telefone", "android", "iphone", "kde connect", "enviar", "send", "compartilhar", "share"] },
  { id: "twitch", order: 36, keywords: ["twitch", "stream", "live", "vod", "clip", "clipe", "chat", "emote", "canal"] },
  { id: "music", order: 42, keywords: ["musica", "música", "music", "playlist", "m3u", "m3u8", "pls", "letra", "lyrics", "lrc", "spotify", "historico", "histórico", "history", "biblioteca", "library", "faixas", "tracks", "mp3", "flac"] },
  { id: "reddit", order: 34, keywords: ["reddit", "sub", "subreddit", "thread", "post", "comentarios", "comentários", "comments", "v.redd.it", "i.redd.it", "galeria", "gallery", "gdpr", "export", "dados", "data"] },
  { id: "bilibili", order: 38, keywords: ["bilibili", "bili", "b23", "danmaku", "comentario", "comentário", "comment", "bullet", "bullet chat", "china", "chines", "chinês", "bangumi"] },
  { id: "games", order: 46, keywords: ["games", "jogos", "jogo", "game", "switch", "nintendo", "steam", "proton", "linux", "clipe", "clip", "print", "screenshot", "captura", "capture", "shadowplay", "game bar", "obs", "protondb", "biblioteca", "library"] },
  { id: "linkedin", order: 44, keywords: ["linkedin", "export", "dados", "data", "conexoes", "conexões", "connections", "mensagens", "messages", "perfil", "profile", "gdpr", "lgpd", "privacidade", "privacy", "curriculo", "currículo"] },
];

export const TOOLS: ToolEntry[] = [
  // ── YouTube ──────────────────────────────────────────────────────────
  { id: "yt-download", category: "youtube", platforms: ALL_OS, status: "ready", href: "/", keywords: ["baixar", "download", "video", "vídeo", "mp4", "mp3", "audio", "áudio", "playlist"] },
  { id: "yt-metadata", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-metadata", keywords: ["metadata", "metadados", "info", "descricao", "descrição", "description", "titulo", "título", "json"] },
  { id: "yt-thumbnails", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-thumbnails", keywords: ["thumbnail", "thumb", "capa", "cover", "imagem", "image", "miniatura"] },
  { id: "yt-subtitles", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-subtitles", keywords: ["legenda", "legendas", "subtitle", "subtitles", "srt", "vtt", "bilingue", "bilíngue", "cc", "closed caption"] },
  { id: "yt-comments", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-comments", keywords: ["comentarios", "comentários", "comments", "capitulos", "capítulos", "chapters", "csv", "json", "exportar", "export"] },
  { id: "yt-livechat", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-livechat", keywords: ["live", "chat", "ao vivo", "stream", "replay", "csv", "json"] },
  { id: "yt-workshop", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-workshop", keywords: ["legenda", "subtitle", "workshop", "traduzir", "translate", "editar legenda", "sincronizar", "sync"] },
  { id: "yt-sponsorblock", category: "youtube", platforms: ALL_OS, status: "ready", runner: "sponsorblock", keywords: ["sponsorblock", "patrocinio", "patrocínio", "sponsor", "pular", "skip", "intro", "outro", "segmentos", "segments", "sem anuncio"] },
  { id: "yt-dislikes", category: "youtube", platforms: ALL_OS, status: "ready", runner: "ryd", keywords: ["dislike", "dislikes", "deslike", "return youtube dislike", "likes", "avaliacao", "avaliação", "rating"] },
  { id: "yt-frames", category: "youtube", platforms: ALL_OS, status: "ready", runner: "yt-frames", keywords: ["thumbnail", "frame", "quadro", "clickbait", "capa real", "hq1", "hq2", "hq3", "miniatura"] },
  { id: "yt-codec", category: "youtube", platforms: ALL_OS, status: "ready", runner: "codec", keywords: ["h264", "codec", "vp9", "av1", "60fps", "extensao", "extensão", "h264ify", "hardware"] },

  // ── Edição de vídeo ──────────────────────────────────────────────────
  { id: "video-clip", category: "video", platforms: ALL_OS, status: "ready", href: "/misc/file-clip", keywords: ["cortar", "corte", "clip", "trim", "trecho", "recortar", "cut"] },
  { id: "video-convert", category: "video", platforms: ALL_OS, status: "ready", href: "/convert", keywords: ["converter", "convert", "reencodar", "reencode", "formato", "format", "mp4", "mkv", "webm", "gif", "compress", "comprimir"] },
  { id: "video-compress", category: "video", platforms: ALL_OS, status: "ready", runner: "video-compress", keywords: ["comprimir", "compress", "tamanho", "size", "discord", "10mb", "8mb", "whatsapp", "email", "anexo", "attachment", "2-pass", "duas passagens", "bitrate", "reduzir"] },
  { id: "video-gif", category: "video", platforms: ALL_OS, status: "ready", runner: "video-gif", keywords: ["gif", "webp", "animado", "animated", "meme", "paleta", "palette", "loop", "converter"] },
  { id: "video-silence", category: "video", platforms: ALL_OS, status: "ready", runner: "video-silence", keywords: ["silencio", "silêncio", "silence", "cortar", "cut", "dead air", "aula", "podcast", "pausa", "jump cut", "automatico", "automático"] },
  { id: "video-subconvert", category: "video", platforms: ALL_OS, status: "ready", runner: "subtitle", keywords: ["legenda", "subtitle", "srt", "vtt", "ass", "converter", "convert", "queimar", "burn", "hardsub", "embutir"] },
  { id: "video-subresync", category: "video", platforms: ALL_OS, status: "ready", runner: "subtitle", keywords: ["legenda", "subtitle", "sincronizar", "sync", "resync", "atrasada", "adiantada", "delay", "fps", "23.976", "25", "dessincronizada"] },
  { id: "video-restore", category: "video", platforms: ALL_OS, status: "ready", runner: "video-restore", keywords: ["restaurar", "restore", "ruido", "ruído", "noise", "granulado", "grain", "cintilacao", "cintilação", "flicker", "banding", "faixa", "degrade", "degradê", "nitidez", "sharpen", "consertar"] },
  { id: "video-stabilize", category: "video", platforms: ALL_OS, status: "ready", runner: "video-restore", keywords: ["estabilizar", "stabilize", "tremor", "tremido", "shake", "shaky", "vidstab", "gimbal", "mao livre", "mão livre", "camera na mao", "câmera na mão"] },
  { id: "video-record", category: "video", platforms: ALL_OS, status: "beta", runner: "record", keywords: ["gravar", "record", "tela", "screen", "captura", "capture", "replay", "estudio", "estúdio", "studio"] },
  { id: "video-editor", category: "video", platforms: ALL_OS, status: "soon", keywords: ["editor", "timeline", "capcut", "multi-track", "transicao", "transição", "transition", "montagem"] },
  { id: "video-captions", category: "video", platforms: ALL_OS, status: "ready", href: "/tools/speech/speech-transcribe", keywords: ["legenda automatica", "legenda automática", "auto caption", "whisper", "transcrever", "transcribe", "transcricao", "transcrição"] },
  { id: "video-tts", category: "video", platforms: ALL_OS, status: "ready", href: "/tools/speech/speech-tts", keywords: ["tts", "texto para voz", "text to speech", "narracao", "narração", "voz", "voice", "locucao", "locução"] },

  // ── X / Twitter ─────────────────────────────────────────────────────
  { id: "x-download", category: "x", platforms: ALL_OS, status: "ready", href: "/", keywords: ["baixar", "download", "video", "vídeo", "imagem", "image", "gif", "post", "tweet", "mp4"] },
  { id: "x-thread", category: "x", platforms: ALL_OS, status: "ready", runner: "x-thread", keywords: ["thread", "unroll", "desenrolar", "fio", "thread reader", "markdown", "ler", "exportar", "export", "pdf"] },
  { id: "x-card", category: "x", platforms: ALL_OS, status: "ready", runner: "x-card", keywords: ["imagem", "image", "screenshot", "card", "print", "tweet to image", "png", "instagram", "compartilhar", "share"] },
  { id: "x-profile", category: "x", platforms: ALL_OS, status: "ready", runner: "x-profile", keywords: ["perfil", "profile", "analytics", "estatisticas", "estatísticas", "engajamento", "engagement", "melhor horario", "melhor horário", "best time", "seguidores", "followers", "raio-x"] },
  { id: "x-media", category: "x", platforms: ALL_OS, status: "ready", runner: "x-media", keywords: ["midia", "mídia", "media", "fotos", "photos", "videos", "vídeos", "perfil inteiro", "em massa", "bulk", "batch", "original", "galeria", "gallery"] },
  { id: "x-search", category: "x", platforms: ALL_OS, status: "ready", runner: "x-search", keywords: ["busca", "buscar", "search", "avancada", "avançada", "advanced", "from:", "since:", "until:", "min_faves", "filter", "trends", "assuntos do momento", "trending"] },
  { id: "x-bookmarks", category: "x", platforms: ALL_OS, status: "beta", runner: "x-bookmarks", keywords: ["favoritos", "bookmarks", "salvos", "saved", "exportar", "export", "pastas", "folders", "json", "csv", "markdown", "html"] },
  { id: "x-unfollow", category: "x", platforms: ALL_OS, status: "beta", runner: "x-unfollow", keywords: ["unfollow", "quem nao me segue", "quem não me segue", "nao segue de volta", "não segue de volta", "not following back", "seguidores", "followers", "seguindo", "following", "deixar de seguir", "whitelist"] },
  { id: "x-archive", category: "x", platforms: ALL_OS, status: "ready", runner: "x-archive", keywords: ["arquivo", "archive", "baixar seus dados", "your data", "zip", "tweets.js", "historico", "histórico", "estatisticas", "estatísticas", "offline"] },
  { id: "x-grok", category: "x", platforms: ALL_OS, status: "beta", runner: "x-grok", keywords: ["grok", "xai", "ia", "ai", "chat", "resumir", "summarize", "busca no x", "x search", "live search", "api key", "perguntar"] },

  // ── Instagram ────────────────────────────────────────────────────────
  // Tudo pela sessão web (cookies capturados pela extensão). Estudos 67-68.
  { id: "ig-download", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-download", keywords: ["baixar", "download", "post", "foto", "photo", "video", "vídeo", "reel", "reels", "igtv", "carrossel", "carousel", "link", "url"] },
  { id: "ig-bulk", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-bulk", keywords: ["baixar varios", "baixar vários", "bulk", "lote", "lista de links", "muitos links", "txt"] },
  { id: "ig-audio", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-audio", keywords: ["audio", "áudio", "mp3", "m4a", "som do reel", "musica", "música", "extrair audio"] },
  { id: "ig-stories", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-stories", keywords: ["stories", "story", "melhores amigos", "close friends", "anonimo", "anônimo", "sem ser visto", "ver stories"] },
  { id: "ig-highlights", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-highlights", keywords: ["highlights", "destaques", "stories salvos", "baixar destaques"] },
  { id: "ig-story-viewers", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-story-viewers", keywords: ["quem viu", "viewers", "visualizacoes", "visualizações", "meus stories", "story views"] },
  { id: "ig-viewer", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-viewer", keywords: ["viewer", "ver perfil", "perfil", "profile", "bio", "seguidores", "followers", "privado", "private", "anonimo", "anônimo"] },
  { id: "ig-avatar", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-avatar", keywords: ["foto de perfil", "profile picture", "avatar", "hd", "alta resolucao", "alta resolução", "zoom"] },
  { id: "ig-profile-media", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-profile-media", keywords: ["baixar perfil", "todos os posts", "all posts", "reels do perfil", "marcados", "tagged", "salvos", "saved", "em massa", "bulk", "backup"] },
  { id: "ig-unfollowers", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-unfollowers", keywords: ["unfollow", "unfollowers", "nao me segue", "não me segue", "quem nao segue", "seguidores", "followers", "deixar de seguir", "whitelist", "lista branca"] },
  { id: "ig-fans", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-fans", keywords: ["fas", "fãs", "fans", "eu nao sigo", "me seguem", "mutuos", "mútuos", "mutuals", "remover seguidor", "remove follower"] },
  { id: "ig-mutuals", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-mutuals", keywords: ["mutuos", "mútuos", "mutuals", "seguem de volta", "amigos", "friends"] },
  { id: "ig-unfollowed", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-unfollowed", keywords: ["quem deixou de me seguir", "unfollowed me", "perdi seguidores", "lost followers", "novos seguidores", "historico", "histórico", "snapshot"] },
  { id: "ig-ghosts", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-ghosts", keywords: ["fantasmas", "ghost followers", "inativos", "inactive", "nao curtem", "não curtem", "engajamento", "top fans"] },
  { id: "ig-whitelist", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-whitelist", keywords: ["whitelist", "lista branca", "proteger", "nunca deixar de seguir", "excecoes", "exceções"] },
  { id: "ig-export", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-export", keywords: ["export", "baixe suas informacoes", "baixe suas informações", "download your information", "zip", "json", "offline", "pedidos pendentes", "pending requests", "bloqueados", "blocked", "melhores amigos"] },
  { id: "ig-analytics", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-analytics", keywords: ["analytics", "analise", "análise", "engajamento", "engagement", "metricas", "métricas", "melhor horario", "melhor horário", "best time", "hashtags", "top posts", "estatisticas", "estatísticas"] },
  { id: "ig-benchmark", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-benchmark", keywords: ["benchmark", "comparar", "compare", "concorrentes", "competitors", "lado a lado", "perfis"] },
  { id: "ig-hashtag", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-hashtag", keywords: ["hashtag", "tag", "explorar", "explore", "recentes", "populares", "top", "relacionadas", "related"] },
  { id: "ig-comments", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-comments", keywords: ["comentarios", "comentários", "comments", "exportar", "export", "csv", "quem comentou"] },
  { id: "ig-likers", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-likers", keywords: ["curtidas", "likes", "likers", "quem curtiu", "exportar", "csv"] },
  { id: "ig-giveaway", category: "instagram", platforms: ALL_OS, status: "ready", runner: "ig-giveaway", keywords: ["sorteio", "giveaway", "sortear", "comment picker", "ganhador", "winner", "promocao", "promoção"] },
  { id: "ig-publish", category: "instagram", platforms: ALL_OS, status: "beta", runner: "ig-publish", keywords: ["publicar", "postar", "publish", "post", "upload", "reel", "story", "carrossel", "carousel", "graph api", "api oficial"] },
  { id: "ig-schedule", category: "instagram", platforms: ALL_OS, status: "beta", runner: "ig-schedule", keywords: ["agendar", "agendamento", "schedule", "scheduler", "postar automaticamente", "auto post", "fila", "queue"] },

  // ── Pinterest ─────────────────────────────────────────────────────
  { id: "pin-download", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-download", keywords: ["baixar", "download", "original", "hd", "qualidade", "quality", "video", "vídeo", "gif", "carrossel", "carousel", "story", "webp", "png", "pin.it"] },
  { id: "pin-board", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-board", keywords: ["backup", "board", "secao", "seção", "section", "exportar", "export", "sincronizar", "sync", "csv", "json", "cookies", "secreto", "secret", "privado", "private", "em massa", "bulk", "todos os pins"] },
  { id: "pin-profile", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-profile", keywords: ["perfil", "profile", "usuario", "usuário", "user", "todos os boards", "criados", "created", "backup", "conta", "account"] },
  { id: "pin-search", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-search", keywords: ["buscar", "search", "pesquisar", "sem ia", "ai", "ia", "slop", "anuncio", "anúncio", "ads", "promovido", "promoted", "filtro", "filter", "videos", "vídeos"] },
  { id: "pin-related", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-related", keywords: ["parecidos", "similar", "similares", "more like this", "mais como este", "relacionados", "related", "visual"] },
  { id: "pin-source", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-source", keywords: ["fonte", "source", "origem", "artista", "artist", "credito", "crédito", "busca reversa", "reverse image search", "google lens", "tineye", "yandex", "link quebrado", "dead link", "wayback", "pin.it", "expandir", "expand", "estatisticas", "stats"] },
  { id: "pin-dupes", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-dupes", keywords: ["duplicados", "duplicates", "duplicate", "repetidos", "iguais", "parecidos", "limpar board", "clean", "unsave", "desfazer save", "dhash"] },
  { id: "pin-palette", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-palette", keywords: ["paleta", "palette", "cores", "colors", "cor", "color", "hex", "css", "moodboard", "dominante", "dominant"] },
  { id: "pin-export", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-export", keywords: ["exportar", "export", "galeria", "gallery", "html", "offline", "pdf", "csv", "json", "moodboard", "imprimir", "print", "planilha", "spreadsheet", "eagle", "notion"] },
  { id: "pin-keywords", category: "pinterest", platforms: ALL_OS, status: "ready", runner: "pin-keywords", keywords: ["palavras-chave", "keywords", "keyword", "seo", "sugestoes", "sugestões", "suggestions", "typeahead", "hashtags", "tendencias", "tendências", "trends", "criador", "creator"] },

  // ── Spotify ──────────────────────────────────────────────────────────
  { id: "spotify-spicetify", category: "spotify", platforms: ALL_OS, status: "beta", runner: "spicetify", keywords: ["spicetify", "tema", "theme", "cor", "color", "css", "personalizar", "customize", "aparencia", "aparência"] },
  { id: "spotify-extensions", category: "spotify", platforms: ALL_OS, status: "beta", runner: "spicetify", keywords: ["spicetify", "extensao", "extensão", "extension", "marketplace", "custom app", "plugin"] },

  // ── Voz e legendas ──────────────────────────────────────────────────
  { id: "speech-transcribe", category: "speech", platforms: ALL_OS, status: "ready", runner: "whisper", keywords: ["transcrever", "transcribe", "transcricao", "transcrição", "whisper", "whisper.cpp", "legenda", "subtitle", "srt", "audio para texto", "speech to text", "offline", "local"] },
  { id: "speech-tts", category: "speech", platforms: ALL_OS, status: "ready", runner: "tts", keywords: ["tts", "texto para voz", "text to speech", "narracao", "narração", "voz", "voice", "edge", "locucao", "locução", "mp3", "gratis", "grátis"] },
  { id: "speech-translate", category: "speech", platforms: ALL_OS, status: "ready", runner: "srt-translate", keywords: ["traduzir legenda", "translate subtitle", "srt", "libretranslate", "ia", "llm", "bilingue", "bilíngue", "traducao", "tradução"] },
  { id: "speech-dub", category: "speech", platforms: ALL_OS, status: "beta", runner: "dub", keywords: ["dublar", "dublagem", "dub", "dubbing", "voz", "voice over", "narrar video", "legenda para voz"] },
  // VoiceStudio-style features that do not exist yet (see docs/tools-reference.md, lote 2)
  { id: "speech-clone", category: "speech", platforms: ALL_OS, status: "beta", runner: "voicestudio", keywords: ["clonar voz", "clone", "voice cloning", "zero-shot", "amostra", "sample", "elevenlabs", "voicestudio"] },
  { id: "speech-design", category: "speech", platforms: ALL_OS, status: "beta", runner: "voicestudio", keywords: ["design de voz", "voice design", "criar voz", "sotaque", "accent", "locutor", "narrador", "voicestudio"] },
  { id: "speech-isolate", category: "speech", platforms: ALL_OS, status: "beta", runner: "voicestudio", keywords: ["isolar voz", "vocal isolation", "separar", "demucs", "instrumental", "acapella", "karaoke", "remover fundo"] },
  { id: "speech-dictation", category: "speech", platforms: ALL_OS, status: "beta", runner: "dictation", keywords: ["ditado", "dictation", "ditar", "speech to text", "atalho", "hotkey"] },

  // ── PDF ──────────────────────────────────────────────────────────────
  // ── Áudio ───────────────────────────────────────────────────────────
  { id: "audio-loudness", category: "audio", platforms: ALL_OS, status: "ready", runner: "audio-clean", keywords: ["loudness", "lufs", "normalizar", "normalize", "volume", "ebu", "r128", "podcast", "youtube", "spotify", "baixo", "alto"] },
  { id: "audio-denoise", category: "audio", platforms: ALL_OS, status: "ready", runner: "audio-clean", keywords: ["ruido", "ruído", "noise", "chiado", "hiss", "ar condicionado", "ventilador", "limpar", "clean", "microfone", "mic", "rnnoise", "denoise"] },

  { id: "pdf-merge", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf", keywords: ["juntar", "merge", "unir", "combinar", "combine", "join"] },
  { id: "pdf-split", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf", keywords: ["dividir", "split", "separar", "paginas", "páginas", "pages", "extrair", "extract"] },
  { id: "pdf-compress", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf", keywords: ["comprimir", "compress", "reduzir", "tamanho", "size", "otimizar", "optimize"] },
  { id: "pdf-convert", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf", keywords: ["converter", "convert", "imagem", "image", "word", "docx", "jpg", "png", "html"] },
  { id: "pdf-ocr", category: "pdf", platforms: ALL_OS, status: "beta", runner: "pdf", keywords: ["ocr", "texto", "text", "reconhecer", "recognize", "escaneado", "scanned", "pesquisavel", "pesquisável", "searchable"] },
  { id: "pdf-repair", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-repair", keywords: ["reparar", "repair", "corrompido", "corrupted", "quebrado", "broken", "nao abre", "não abre", "xref", "recuperar", "recover", "consertar", "fix"] },
  { id: "pdf-password", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-write", keywords: ["senha", "password", "proteger", "protect", "cifrar", "encrypt", "aes", "permissao", "permissão", "permission", "bloquear", "impressao", "impressão", "copiar"] },
  { id: "pdf-watermark", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-write", keywords: ["marca d agua", "marca d'água", "watermark", "carimbo", "stamp", "confidencial", "numerar", "numeracao", "numeração", "bates", "rodape", "rodapé", "cabecalho", "cabeçalho"] },
  { id: "pdf-crop", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-write", keywords: ["cortar", "crop", "margem", "margin", "e-reader", "kindle", "remarkable", "aproveitar tela", "cropbox", "artigo", "paper"] },
  { id: "pdf-outline", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-write", keywords: ["sumario", "sumário", "indice", "índice", "bookmark", "marcador", "outline", "capitulo", "capítulo", "navegacao", "navegação", "toc"] },
  { id: "pdf-redaction", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-redaction", keywords: ["tarja", "redaction", "redact", "censura", "censored", "vazamento", "leak", "texto escondido", "hidden text", "confidencial", "lgpd", "auditoria"] },
  { id: "pdf-sanitize", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf", keywords: ["sanitizar", "sanitize", "seguro", "safe", "dangerzone", "malware", "javascript", "limpar pdf"] },

  // ── CTF e análise ───────────────────────────────────────────────────
  { id: "ctf-hash", category: "ctf", platforms: ALL_OS, status: "ready", runner: "ctf", keywords: ["hash", "md5", "sha1", "sha256", "sha512", "crc32", "hmac", "checksum", "verificar", "verify", "identificar", "hashid", "bcrypt", "integridade"] },
  { id: "ctf-magic", category: "ctf", platforms: ALL_OS, status: "ready", runner: "ctf", keywords: ["magic bytes", "assinatura", "signature", "tipo de arquivo", "file type", "strings", "entropia", "entropy", "embutido", "embedded", "esteganografia", "steganography", "extensao errada", "extensão errada"] },
  { id: "ctf-cipher", category: "ctf", platforms: ALL_OS, status: "ready", runner: "ctf", keywords: ["cifra", "cipher", "cesar", "césar", "caesar", "rot13", "atbash", "vigenere", "vigenère", "rail fence", "criptografia classica", "criptografia clássica", "quebrar", "brute force"] },
  { id: "ctf-xor", category: "ctf", platforms: ALL_OS, status: "ready", runner: "ctf", keywords: ["xor", "chave", "key", "brute force", "forca bruta", "força bruta", "hamming", "repeating key", "cryptopals", "single byte"] },
  { id: "ctf-encode", category: "ctf", platforms: ALL_OS, status: "ready", runner: "ctf", keywords: ["base64", "base32", "hex", "url", "percent", "html", "entidade", "entity", "binario", "binário", "binary", "morse", "codificar", "encode", "decodificar", "decode", "cyberchef"] },
  { id: "ctf-freq", category: "ctf", platforms: ALL_OS, status: "ready", runner: "ctf", keywords: ["frequencia", "frequência", "frequency", "histograma", "histogram", "entropia", "entropy", "indice de coincidencia", "índice de coincidência", "analise", "análise", "criptanalise", "criptanálise"] },

  // ── Documentos ──────────────────────────────────────────────────────
  { id: "doc-slideshare", category: "documents", platforms: ALL_OS, status: "ready", runner: "slideshare", keywords: ["slideshare", "slides", "apresentacao", "apresentação", "pdf", "baixar slides"] },
  { id: "doc-google", category: "documents", platforms: ALL_OS, status: "ready", runner: "gdocs", keywords: ["google docs", "google slides", "google sheets", "planilha", "documento", "apresentacao", "apresentação", "exportar", "export", "docx", "pptx", "xlsx"] },
  { id: "doc-calameo", category: "documents", platforms: ALL_OS, status: "beta", runner: "calameo", keywords: ["calameo", "revista", "magazine", "svg", "paginas", "páginas", "flipbook"] },
  { id: "doc-gallery", category: "documents", platforms: ALL_OS, status: "ready", runner: "gallery", keywords: ["gallery-dl", "galeria", "gallery", "imagens", "images", "pinterest", "instagram", "artstation", "behance", "deviantart", "reddit", "twitter", "x", "pixiv", "em massa", "bulk"] },
  { id: "doc-scribd", category: "documents", platforms: ALL_OS, status: "soon", keywords: ["scribd", "everand", "ebook", "livro", "book", "audiobook"] },

  // ── Imagens ─────────────────────────────────────────────────────────
  { id: "img-upscale", category: "images", platforms: ALL_OS, status: "beta", runner: "upscale", keywords: ["upscale", "upscayl", "aumentar resolucao", "aumentar resolução", "real-esrgan", "esrgan", "ia", "ai", "melhorar imagem", "4x", "gpu", "vulkan"] },
  { id: "img-resize", category: "images", platforms: ALL_OS, status: "ready", runner: "resize", keywords: ["redimensionar", "resize", "reduzir", "shrink", "lote", "batch", "largura", "width", "porcentagem", "percent", "converter imagem", "jpg", "png", "webp"] },
  { id: "img-exif", category: "images", platforms: ALL_OS, status: "ready", runner: "img-exif", keywords: ["exif", "metadados", "metadata", "gps", "localizacao", "localização", "location", "privacidade", "privacy", "limpar", "strip", "camera", "câmera", "serial"] },
  { id: "img-icon", category: "images", platforms: ALL_OS, status: "ready", runner: "img-icon", keywords: ["icone", "ícone", "icon", "favicon", "ico", "icns", "apple-touch", "pwa", "manifest", "app", "aplicativo", "logo", "site"] },
  { id: "img-compress", category: "images", platforms: ALL_OS, status: "ready", runner: "img-compress", keywords: ["comprimir", "compress", "tamanho", "size", "kb", "mb", "reduzir", "anexo", "attachment", "email", "upload", "qualidade", "quality", "jpeg", "jpg", "lote", "batch"] },
  { id: "img-dupes", category: "images", platforms: ALL_OS, status: "ready", runner: "img-dupes", keywords: ["duplicadas", "duplicates", "repetidas", "parecidas", "similar", "phash", "dhash", "fotos", "photos", "galeria", "espaco", "espaço", "limpar", "whatsapp", "recomprimida"] },
  { id: "img-ocr", category: "images", platforms: ALL_OS, status: "beta", runner: "ocr", keywords: ["ocr", "texto da imagem", "text extractor", "copiar texto", "powertoys", "tesseract"] },

  // ── Arquivos ────────────────────────────────────────────────────────
  { id: "files-dupes", category: "files", platforms: ALL_OS, status: "ready", runner: "dupes", keywords: ["duplicados", "duplicates", "duplicate", "repetidos", "czkawka", "espaco", "espaço", "space", "limpar", "clean", "hash"] },
  { id: "files-rename", category: "files", platforms: ALL_OS, status: "ready", runner: "rename", keywords: ["renomear", "rename", "em massa", "bulk", "regex", "powerrename", "numerar", "contador", "counter", "aulas"] },
  { id: "files-shred", category: "files", platforms: ALL_OS, status: "ready", runner: "shred", keywords: ["apagar", "delete", "seguro", "secure", "shred", "sobrescrever", "overwrite", "wipe", "recuperar", "irrecuperavel", "irrecuperável", "privacidade", "vender pc"] },
  { id: "files-search", category: "files", platforms: ALL_OS, status: "ready", runner: "file-search", keywords: ["buscar", "search", "procurar", "find", "everything", "spotlight", "mdfind", "fd", "arquivo", "file", "instantaneo", "instantâneo"] },
  { id: "files-awake", category: "files", platforms: ALL_OS, status: "ready", runner: "awake", keywords: ["manter acordado", "keep awake", "nao dormir", "não dormir", "suspender", "sleep", "caffeine", "powertoys awake", "tela ligada"] },

  // ── Downloads ───────────────────────────────────────────────────────
  { id: "dl-aria2", category: "downloads", platforms: ALL_OS, status: "ready", runner: "aria2", keywords: ["aria2", "acelerado", "accelerated", "multi conexao", "multi conexão", "conexoes", "connections", "arquivo grande", "large file", "zip", "iso", "resume", "retomar"] },
  { id: "dl-manifest", category: "downloads", platforms: ALL_OS, status: "ready", runner: "manifest", keywords: ["m3u8", "mpd", "hls", "dash", "manifesto", "manifest", "stream", "ffmpeg", "player", "aula", "referer", "cookie"] },

  // ── Celular ─────────────────────────────────────────────────────────
  { id: "phone-send", category: "phone", platforms: ALL_OS, status: "ready", runner: "kdeconnect", keywords: ["kde connect", "kdeconnect", "celular", "phone", "enviar arquivo", "send file", "compartilhar", "share", "android", "iphone", "link", "clipboard"] },

  // ── Sistema ──────────────────────────────────────────────────────────
  { id: "sys-clean", category: "system", platforms: ALL_OS, status: "ready", runner: "sysclean", keywords: ["limpar", "limpeza", "clean", "cleaner", "cache", "temporarios", "temporários", "temp", "logs", "lixo", "junk", "ccleaner", "navegador", "browser"] },
  { id: "sys-disk", category: "system", platforms: ALL_OS, status: "ready", runner: "disk", keywords: ["disco", "disk", "espaco", "espaço", "space", "treemap", "analisador", "analyzer", "armazenamento", "storage", "pastas grandes"] },
  { id: "sys-startup", category: "system", platforms: ALL_OS, status: "beta", runner: "startup", keywords: ["inicializacao", "inicialização", "startup", "boot", "login items", "iniciar com o sistema", "autostart"] },
  { id: "sys-uninstall", category: "system", platforms: ALL_OS, status: "beta", runner: "uninstall", keywords: ["desinstalar", "uninstall", "remover programa", "remove app", "sobras", "leftovers", "aplicativos", "apps"] },
  { id: "sys-debloat", category: "system", platforms: ["windows"], status: "beta", runner: "debloat", keywords: ["debloat", "bloatware", "remover apps windows", "windows", "xbox", "cortana", "onedrive", "edge", "pre-instalado", "pré-instalado", "preinstalled"] },
  { id: "sys-registry", category: "system", platforms: ["windows"], status: "beta", runner: "winreg", keywords: ["registro", "registry", "regedit", "chaves orfas", "chaves órfãs", "orphaned", "windows"] },
  { id: "sys-privacy", category: "system", platforms: ["windows"], status: "beta", runner: "win-tweaks", keywords: ["privacidade", "privacy", "telemetria", "telemetry", "rastreamento", "tracking", "anuncios", "anúncios", "ads", "windows", "sophia", "ajustes", "tweaks", "explorer", "taskbar", "copilot", "recall"] },
  { id: "sys-harden", category: "system", platforms: ["windows"], status: "beta", runner: "win-harden", keywords: ["endurecer", "harden", "hardentools", "seguranca", "segurança", "security", "macros", "office", "autorun", "uac", "defender", "windows"] },
  { id: "sys-updater", category: "system", platforms: ["windows"], status: "beta", runner: "updater", keywords: ["atualizar programas", "update apps", "winget", "chocolatey", "scoop", "atualizador", "updater", "windows"] },

  // ── Automação ────────────────────────────────────────────────────────
  { id: "auto-clicker", category: "automation", platforms: ALL_OS, status: "beta", runner: "autoclick", keywords: ["autoclicker", "auto clicker", "auto click", "cliques", "clicks", "cps", "mouse", "hotkey", "atalho", "windows"] },

  // ── IA ───────────────────────────────────────────────────────────────
  { id: "ai-keys", category: "ai", platforms: ALL_OS, status: "ready", runner: "keys", keywords: ["chaves", "keys", "api key", "token", "saldo", "balance", "uso", "usage", "relay", "openai", "anthropic", "claude", "gemini"] },
  { id: "ai-prices", category: "ai", platforms: ALL_OS, status: "ready", runner: "pricing", keywords: ["preco", "preço", "price", "prices", "comparar", "compare", "custo", "cost", "tokens", "modelo", "model", "litellm", "contexto", "context"] },
  { id: "ai-usage", category: "ai", platforms: ALL_OS, status: "ready", runner: "usage", keywords: ["uso", "usage", "gasto", "spent", "custo", "cost", "tokens", "ledger", "quanto gastei", "ccusage", "relatorio", "relatório"] },
  { id: "ai-ollama", category: "ai", platforms: ALL_OS, status: "ready", runner: "ollama", keywords: ["ollama", "modelo local", "local model", "llm", "offline", "baixar modelo", "pull", "llama", "qwen", "gemma", "gguf"] },
  { id: "ai-mcp", category: "ai", platforms: ALL_OS, status: "beta", runner: "mcp", keywords: ["mcp", "agente", "agent", "claude", "goose", "cursor", "servidor mcp", "automatizar", "tools"] },
  { id: "ai-humanize", category: "ai", platforms: ALL_OS, status: "beta", runner: "humanize", keywords: ["humanizar", "humanize", "humanizer", "texto", "text", "reescrever", "rewrite", "cara de ia", "ai writing", "wikipedia", "estilo", "style"] },
  { id: "tw-emotes", category: "twitch", platforms: ALL_OS, status: "ready", runner: "tw-emotes", keywords: ["emote", "emotes", "badge", "badges", "bttv", "ffz", "7tv", "seventv", "twitch", "canal", "pack", "sticker"] },
  { id: "tw-chat", category: "twitch", platforms: ALL_OS, status: "ready", runner: "tw-chat", keywords: ["chat", "replay", "vod", "clipe", "clip", "twitch", "srt", "csv", "json", "legenda", "picos", "highlights"] },
  { id: "music-playlist", category: "music", platforms: ALL_OS, status: "ready", runner: "music-playlist", keywords: ["playlist", "m3u", "m3u8", "pls", "spotify", "exportify", "csv", "espelhar", "mirror", "tocador", "player", "offline", "biblioteca", "library", "casar", "match", "faltando", "missing", "foobar", "vlc"] },
  { id: "music-lyrics", category: "music", platforms: ALL_OS, status: "ready", runner: "music-lyrics", keywords: ["letra", "lyrics", "lrc", "sincronizada", "synced", "karaoke", "lrclib", "id3", "tag", "mp3", "flac", "lote", "batch", "legenda"] },
  { id: "music-history", category: "music", platforms: ALL_OS, status: "ready", runner: "music-history", keywords: ["spotify", "historico", "histórico", "history", "wrapped", "streaming history", "export", "gdpr", "dados", "data", "estatisticas", "estatísticas", "stats", "top artistas", "skip", "pulados", "sequencia", "sequência", "streak", "csv", "json"] },
  { id: "rd-download", category: "reddit", platforms: ALL_OS, status: "ready", runner: "rd-download", keywords: ["reddit", "baixar", "download", "video", "vídeo", "com audio", "com áudio", "com som", "sound", "v.redd.it", "i.redd.it", "redd.it", "galeria", "gallery", "imagem", "image", "redgifs", "gif", "post", "mudo"] },
  { id: "rd-thread", category: "reddit", platforms: ALL_OS, status: "ready", runner: "rd-thread", keywords: ["reddit", "thread", "comentarios", "comentários", "comments", "backup", "arquivar", "archive", "offline", "markdown", "html", "json", "salvar", "save", "discussao", "discussão", "apagado", "deleted"] },
  { id: "rd-gdpr", category: "reddit", platforms: ALL_OS, status: "ready", runner: "rd-gdpr", keywords: ["reddit", "gdpr", "export", "exportar", "dados", "data request", "csv", "zip", "meus dados", "my data", "historico", "histórico", "estatisticas", "estatísticas", "stats", "salvos", "saved", "votos", "votes", "lgpd"] },
  { id: "img-stitch", category: "images", platforms: ALL_OS, status: "ready", runner: "img-stitch", keywords: ["costurar", "stitch", "print", "prints", "screenshot", "juntar", "emendar", "conversa", "chat", "rolagem", "scroll", "imagem longa", "long screenshot", "sobreposicao", "sobreposição", "overlap", "empilhar", "stack", "merge"] },
  { id: "img-sprite", category: "images", platforms: ALL_OS, status: "ready", runner: "img-sprite", keywords: ["sprite", "spritesheet", "sprite sheet", "atlas", "texturepacker", "fatiar", "slice", "cortar", "grade", "grid", "quadros", "frames", "jogo", "game", "gamedev", "godot", "unity", "lote", "batch", "redimensionar", "resize", "pasta", "regra"] },
  { id: "bili-danmaku", category: "bilibili", platforms: ALL_OS, status: "ready", runner: "bili-danmaku", keywords: ["danmaku", "comentario", "comentário", "comment", "bilibili", "bili", "b23", "xml", "ass", "json", "legenda", "subtitle", "exportar", "export", "bullet", "bangumi", "cid"] },
  { id: "bili-danmaku-burn", category: "bilibili", platforms: ALL_OS, status: "ready", runner: "bili-danmaku-burn", keywords: ["danmaku", "queimar", "burn", "hardsub", "ass", "clipe", "clip", "mp4", "ffmpeg", "bilibili", "bili", "compartilhar", "share", "cortar", "trim", "legenda", "subtitle"] },
  { id: "switch-album", category: "games", platforms: ALL_OS, status: "ready", runner: "switch-album", keywords: ["switch", "nintendo", "album", "álbum", "sd", "cartao", "cartão", "print", "screenshot", "clipe", "clip", "importar", "import", "organizar", "organize", "renomear", "rename", "duplicado", "dedupe", "jogo", "game"] },
  { id: "clip-organizer", category: "games", platforms: ALL_OS, status: "ready", runner: "clip-organizer", keywords: ["clipe", "clip", "clips", "print", "screenshot", "captura", "capture", "game bar", "gamebar", "xbox", "shadowplay", "nvidia", "obs", "steam", "organizar", "organize", "pasta", "folder", "jogo", "game", "duplicado", "dedupe", "comprimir", "compress"] },
  { id: "protondb", category: "games", platforms: ALL_OS, status: "ready", runner: "protondb", keywords: ["protondb", "proton", "linux", "steam deck", "deck", "roda", "runs", "compativel", "compatível", "tier", "platinum", "gold", "borked", "appid", "steam", "biblioteca", "library", "comprar", "buy", "wine"] },
  { id: "sys-hosts", category: "system", platforms: ALL_OS, status: "ready", runner: "sys-hosts", keywords: ["hosts", "bloquear", "block", "anuncio", "anúncio", "ads", "adblock", "telemetria", "telemetry", "rastreamento", "tracking", "privacidade", "privacy", "dns", "stevenblack", "adaway", "pihole", "lista", "blocklist", "whitelist"] },
  { id: "wa-sticker", category: "video", platforms: ALL_OS, status: "ready", runner: "wa-sticker", keywords: ["figurinha", "figurinhas", "sticker", "stickers", "whatsapp", "telegram", "webp", "webm", "animado", "animated", "512", "pacote", "pack", "emoji", "transparente", "transparent", "meme"] },
  { id: "pdf-markdown", category: "pdf", platforms: ALL_OS, status: "ready", runner: "pdf-markdown", keywords: ["markdown", "md", "pdf para markdown", "pdf to markdown", "llm", "chatgpt", "claude", "texto limpo", "clean text", "duas colunas", "two columns", "tabela", "table", "titulo", "heading", "extrair texto", "extract text", "rag", "ocr"] },
  { id: "li-overview", category: "linkedin", platforms: ALL_OS, status: "ready", runner: "li-overview", keywords: ["linkedin", "export", "panorama", "dashboard", "overview", "dados", "data", "anuncios", "anúncios", "ads", "targeting", "privacidade", "privacy", "relatorio", "relatório", "inventario", "inventário"] },
  { id: "li-connections", category: "linkedin", platforms: ALL_OS, status: "ready", runner: "li-connections", keywords: ["linkedin", "conexoes", "conexões", "connections", "contatos", "contacts", "csv", "empresa", "company", "cargo", "position", "duplicados", "duplicates", "email", "exportar", "export", "filtro", "filter"] },
  { id: "li-messages", category: "linkedin", platforms: ALL_OS, status: "ready", runner: "li-messages", keywords: ["linkedin", "mensagens", "messages", "inbox", "conversa", "conversation", "chat", "historico", "histórico", "html", "markdown", "backup", "export"] },
  { id: "li-checklist", category: "linkedin", platforms: ALL_OS, status: "ready", runner: "li-checklist", keywords: ["linkedin", "perfil", "profile", "score", "checklist", "completude", "completeness", "otimizar", "optimize", "headline", "resumo", "summary", "skills", "competencias", "competências", "recomendacoes", "recomendações"] },
];

export function categoryById(id: string): ToolCategory | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export function toolById(id: string): ToolEntry | undefined {
  return TOOLS.find((t) => t.id === id);
}

export function toolsOf(categoryId: string): ToolEntry[] {
  return TOOLS.filter((t) => t.category === categoryId);
}

/** Rota que o tile abre. */
export function toolHref(tool: ToolEntry): string {
  return tool.href ?? `/tools/${tool.category}/${tool.id}`;
}

export function isCrossPlatform(tool: ToolEntry): boolean {
  return ALL_OS.every((os) => tool.platforms.includes(os));
}

export function matchesPlatform(tool: ToolEntry, filter: PlatformFilter): boolean {
  if (filter === "all") return true;
  if (filter === "cross") return isCrossPlatform(tool);
  return tool.platforms.includes(filter);
}

/** Minúsculas e sem acento, para "vídeo" e "video" acharem a mesma coisa. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export type Translate = (key: string) => string;

export type IndexedTool = {
  tool: ToolEntry;
  name: string;
  desc: string;
  /** Texto normalizado onde a busca procura. */
  hay: string;
};

/**
 * Monta o índice com os textos traduzidos. O nome da categoria entra no
 * texto de cada ferramenta, então "instagram" acha tudo de Instagram mesmo
 * que a ferramenta não repita a palavra.
 */
let cachedIndex: IndexedTool[] | null = null;
let cachedSampleName: string | null = null;

export function buildIndex(t: Translate): IndexedTool[] {
  const sample = t("tools.catalog.yt-download.name");
  if (cachedIndex && cachedSampleName === sample) {
    return cachedIndex;
  }
  cachedSampleName = sample;
  cachedIndex = TOOLS.map((tool) => {
    const cat = categoryById(tool.category);
    const name = t(`tools.catalog.${tool.id}.name`);
    const desc = t(`tools.catalog.${tool.id}.desc`);
    const catName = cat ? t(`tools.categories.${cat.id}.name`) : "";
    const parts = [name, desc, catName, ...tool.keywords, ...(cat?.keywords ?? []), ...tool.platforms];
    return { tool, name, desc, hay: normalize(parts.join(" ")) };
  });
  return cachedIndex;
}

/** Todas as palavras da busca precisam aparecer, em qualquer ordem. */
export function matchesQuery(entry: IndexedTool, query: string): boolean {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  return tokens.every((tok) => entry.hay.includes(tok));
}

export type CategoryGroup = { category: ToolCategory; tools: IndexedTool[] };

/** Resultado da busca agrupado por categoria, na ordem do catálogo. */
export function search(index: IndexedTool[], query: string, filter: PlatformFilter, categoryId?: string): CategoryGroup[] {
  const groups: CategoryGroup[] = [];
  for (const category of [...CATEGORIES].sort((a, b) => a.order - b.order)) {
    if (categoryId && category.id !== categoryId) continue;
    const tools = index.filter(
      (e) => e.tool.category === category.id && matchesPlatform(e.tool, filter) && matchesQuery(e, query),
    );
    if (tools.length > 0) groups.push({ category, tools });
  }
  return groups;
}
