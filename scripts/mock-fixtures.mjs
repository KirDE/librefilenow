// @ts-nocheck
/**
 * Fictional sample data for the mocked Tauri backend (previews and UI lint only).
 * Nothing here is shipped with the app. Titles, authors and links are made up.
 */

const MB = 1024 * 1024;

/** A flat two-colour picture as a data URI, so previews need no network. */
function thumb(seed) {
  const inks = [
    ["#2A34C9", "#F2533F"],
    ["#161A4B", "#8F9BFF"],
    ["#F2533F", "#161A4B"],
    ["#8F9BFF", "#EEF0F6"],
  ];
  const [a, b] = inks[seed % inks.length];
  const shapes = [
    `<circle cx="112" cy="46" r="34" fill="${b}"/>`,
    `<path d="M0 90 60 30l34 34 22-20 44 46z" fill="${b}"/>`,
    `<path d="M20 90V40h22v50M56 90V20h22v70M92 90V52h22v38M128 90V32h22v58" fill="${b}"/>`,
    `<path d="M0 62c30-26 52 22 82-4s48-18 78 2v30H0z" fill="${b}"/>`,
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><path fill="${a}" d="M0 0h160v90H0z"/>${shapes[(seed * 3 + 1) % shapes.length]}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const base = {
  thumbnail_url: null,
  file_path: null,
  file_size_bytes: null,
  file_count: null,
  speed_bytes_per_sec: 0,
  eta_seconds: null,
  can_pause: true,
};

export function sampleQueue() {
  return [
    {
      ...base,
      id: 101,
      url: "https://www.youtube.com/watch?v=sample-tidal",
      platform: "youtube",
      title: "How a tidal power station is built, from survey to switch-on",
      author: "Northbank Engineering",
      status: { type: "Active" },
      phase: "downloading",
      percent: 64,
      speed_bytes_per_sec: 8.4 * MB,
      downloaded_bytes: 412 * MB,
      total_bytes: 644 * MB,
      eta_seconds: 28,
      kind: "video",
      quality: "1080p",
      thumbnail_url: thumb(0),
      duration_seconds: 1124,
    },
    {
      ...base,
      id: 102,
      url: "https://soundcloud.com/sample/harbour",
      platform: "soundcloud",
      title: "Harbour recordings, side B",
      author: "Ines Vallory",
      status: { type: "Active" },
      phase: "downloading",
      percent: 31,
      speed_bytes_per_sec: 1.9 * MB,
      downloaded_bytes: 14 * MB,
      total_bytes: 46 * MB,
      eta_seconds: 17,
      kind: "audio",
      quality: "audio",
      download_mode: "audio",
    },
    {
      ...base,
      id: 103,
      url: "https://vimeo.com/000000001",
      platform: "vimeo",
      title: "Paper mill, a short documentary",
      author: "Studio Farolillo",
      status: { type: "Paused" },
      percent: 48,
      downloaded_bytes: 503 * MB,
      total_bytes: 1048 * MB,
      kind: "video",
      quality: "best",
      thumbnail_url: thumb(1),
      duration_seconds: 1892,
    },
    {
      ...base,
      id: 104,
      url: "https://www.instagram.com/p/sample/",
      platform: "instagram",
      title: "Ceramics fair, twelve photos",
      author: "taller.arcilla.example",
      status: { type: "Queued" },
      percent: 0,
      downloaded_bytes: 0,
      total_bytes: null,
      kind: "image",
    },
    {
      ...base,
      id: 105,
      url: "https://www.twitch.tv/videos/0000001",
      platform: "twitch",
      title: "Restoring a 1984 synthesiser, part 3",
      author: "circuitbench_example",
      status: { type: "Queued" },
      percent: 0,
      downloaded_bytes: 0,
      total_bytes: null,
      kind: "video",
      quality: "720p",
    },
    {
      ...base,
      id: 106,
      url: "https://www.reddit.com/r/sample/comments/1/",
      platform: "reddit",
      title: "Night train window, 40 minutes",
      status: { type: "Error", data: { message: "HTTP Error 429: Too Many Requests" } },
      percent: 12,
      downloaded_bytes: 9 * MB,
      total_bytes: 75 * MB,
      kind: "video",
    },
    {
      ...base,
      id: 107,
      url: "https://www.youtube.com/watch?v=sample-type",
      platform: "youtube",
      title: "Setting metal type by hand",
      author: "Imprenta Sol",
      status: { type: "Complete", data: { success: true } },
      percent: 100,
      downloaded_bytes: 288 * MB,
      total_bytes: 288 * MB,
      file_size_bytes: 288 * MB,
      file_path: "C:\\Users\\user\\Downloads\\LibreGet\\Setting metal type by hand.mp4",
      kind: "video",
      quality: "1080p",
      thumbnail_url: thumb(2),
      duration_seconds: 764,
    },
  ];
}

const HISTORY_ROWS = [
  ["youtube", "Setting metal type by hand", "video", 288],
  ["instagram", "Ceramics fair, opening day", "image", 18],
  ["tiktok", "One minute knife sharpening", "video", 11],
  ["soundcloud", "Harbour recordings, side A", "audio", 52],
  ["youtube", "Mapping the seafloor with sound", "video", 734],
  ["twitter", "Launch window animation", "video", 9],
  ["vimeo", "Glasshouse, full film", "video", 1892],
  ["reddit", "Rain on a tin roof, one hour", "video", 143],
  ["pinterest", "Poster references", "image", 31],
  ["youtube", "Bread for beginners, lesson 4", "video", 402],
  ["twitch", "Restoring a 1984 synthesiser, part 2", "video", 2210],
  ["direct_file", "field-guide-2026.pdf", "pdf", 24],
];

export function sampleHistory(count = 200, now = Date.now()) {
  const rows = [];
  for (let i = 0; i < count; i++) {
    const [platform, title, kind, size] = HISTORY_ROWS[i % HISTORY_ROWS.length];
    const failed = i % 17 === 7;
    const round = Math.floor(i / HISTORY_ROWS.length);
    rows.push({
      id: 5000 - i,
      url: `https://example.com/${platform}/${i}`,
      platform,
      title: round === 0 ? title : `${title} (${round + 1})`,
      file_path: failed ? null : `C:\\Users\\user\\Downloads\\LibreGet\\${title}.${kind === "audio" ? "mp3" : kind === "image" ? "jpg" : kind === "pdf" ? "pdf" : "mp4"}`,
      file_size_bytes: failed ? null : Math.round((size + round * 3) * MB),
      total_bytes: null,
      success: !failed,
      error: failed ? "HTTP Error 403: Forbidden" : null,
      completed_at: Math.floor(now / 1000) - Math.round(i * 5.3 * 3600) - 900,
      thumbnail_url: kind === "video" && i % 3 !== 2 ? thumb(i) : null,
      kind,
    });
  }
  return rows;
}

export const samplePreview = {
  title: "How a tidal power station is built, from survey to switch-on",
  author: "Northbank Engineering",
  thumbnail_url: thumb(0),
  duration_seconds: 1124,
};

export const sampleSearch = [0, 1, 2, 3].map((i) => ({
  id: `s${i}`,
  title: ["Tidal power explained", "Inside a tidal lagoon", "Turbine blades, start to finish", "Slack water, a short film"][i],
  author: ["Northbank Engineering", "Open Estuary", "Workshop Hours", "Studio Farolillo"][i],
  duration: 420 + i * 311,
  thumbnail_url: thumb(i),
  url: `https://www.youtube.com/watch?v=sample-${i}`,
  platform: "youtube",
}));

export const sampleFormats = [
  { format_id: "137", ext: "mp4", resolution: "1920x1080", width: 1920, height: 1080, fps: 30, vcodec: "avc1", acodec: "none", filesize: 602 * MB, tbr: 4400, has_video: true, has_audio: false, format_note: "1080p" },
  { format_id: "136", ext: "mp4", resolution: "1280x720", width: 1280, height: 720, fps: 30, vcodec: "avc1", acodec: "none", filesize: 301 * MB, tbr: 2200, has_video: true, has_audio: false, format_note: "720p" },
  { format_id: "140", ext: "m4a", resolution: null, width: null, height: null, fps: null, vcodec: "none", acodec: "mp4a", filesize: 17 * MB, tbr: 128, has_video: false, has_audio: true, format_note: "medium" },
];

const DAY = 86400;
const unix = () => Math.floor(Date.now() / 1000);

export const sampleNamiProfiles = [
  { url: "https://www.instagram.com/estuary.birds", username: "estuary.birds", platform: "instagram", added_at: 1, last_pulled_at: unix() - 2 * DAY },
  { url: "https://www.instagram.com/studio.farolillo", username: "studio.farolillo", platform: "instagram", added_at: 1, last_pulled_at: null },
  { url: "https://www.tiktok.com/@workshop_hours", username: "workshop_hours", platform: "tiktok", added_at: 1, last_pulled_at: unix() - 9 * DAY },
];

export const sampleNamiHistory = ["estuary.birds", "studio.farolillo", "workshop_hours", "estuary.birds"].map((author, i) => ({
  id: `record-${i}`,
  platform: i === 2 ? "tiktok" : "instagram",
  post_id: `post-${i}`,
  author,
  url: "https://example.com/",
  file_path: `D:\\Media\\Nami\\${author}\\${i}.${i % 2 ? "mp4" : "dat"}`,
  file_size: (3 + i * 7) * MB,
  downloaded_at: unix() - i * DAY,
}));

const image = (i) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="${["#46509e", "#b4533f", "#7a7f94", "#2f4858"][i % 4]}"/><circle cx="${4 + i * 2}" cy="5" r="3" fill="#ffffff55"/></svg>`)}`;

const courseCommands = { check_session: "sample_session", logout: "sample_ok", list: "sample_courses", refresh: "sample_courses", download: "sample_ok" };

/** Answers of the plugin_command bridge, by command name. */
export const samplePluginCommands = {
  get_platforms: ["Hotmart", "Udemy", "Kiwify", "Rocketseat"].map((name, i) => ({
    id: name.toLowerCase(),
    name,
    color: "#46509e",
    icon: name.toLowerCase(),
    login_methods: [
      { method_type: "email_password", command: "sample_ok", extra_fields: [] },
      { method_type: "cookies", command: "sample_ok", extra_fields: [] },
    ],
    commands: { ...courseCommands, check_session: i === 0 ? "sample_session" : i === 1 ? "sample_expired" : "sample_signed_out" },
    features: {},
  })),
  sample_session: "reader@example.com",
  sample_courses: ["Introduction to field recording", "Typography for interfaces", "Soldering from scratch", "River ecology, a practical course", "Darkroom printing at home"].map((name, i) => ({
    id: i + 1,
    name,
    price: "",
    image_url: image(i),
  })),
  get_hwaccel_info: { encoders: ["h264_nvenc"], decoders: [], recommended_video_encoder: "h264_nvenc", recommended_decoder: null },
  probe_file: {
    duration_seconds: 724,
    format_name: "mov",
    format_long_name: "QuickTime",
    file_size_bytes: 402 * MB,
    bit_rate: 4400000,
    streams: [
      { index: 0, codec_type: "video", codec_name: "h264", codec_long_name: "H.264", width: 1920, height: 1080 },
      { index: 1, codec_type: "audio", codec_name: "aac", codec_long_name: "AAC" },
    ],
  },
  telegram_check_session: "+1 555 0100",
  telegram_list_chats: ["Open Estuary archive", "Field recordings", "Studio Farolillo", "Workshop Hours", "Notes to self"].map((title, i) => ({
    id: i + 1,
    title,
    chat_type: ["channel", "channel", "group", "group", "private"][i],
  })),
  telegram_list_media: ["dawn-chorus.flac", "tide-table-2026.pdf", "timelapse.mp4", "harbour.jpg", "interview-part-2.mp3", "workbench.mp4"].map((file_name, i) => ({
    message_id: 100 + i,
    file_name,
    file_size: (4 + i * 23) * MB,
    media_type: ["audio", "document", "video", "photo", "audio", "video"][i],
    date: unix() - i * DAY,
  })),
};

const hour = 3600_000;

/** Answers for the settings panels, by command name. */
export const sampleSettingsCommands = {
  cookies_list: {
    cookies_dir: "D:\\Media\\cookies",
    registry: {
      buckets: {
        "youtube.com": {
          platform_kind: "youtube",
          enabled: true,
          accounts: [
            { slug: "_default", alias: "Main account", source_url: "https://www.youtube.com/feed/subscriptions", source_label: "Firefox", captured_at_ms: Date.now() - 30 * hour, cookie_count: 24, last_used_at_ms: null },
            { slug: "studio", alias: "Studio account", source_url: null, source_label: null, captured_at_ms: Date.now() - 90 * hour, cookie_count: 19, last_used_at_ms: null },
          ],
        },
        "instagram.com": {
          platform_kind: "instagram",
          enabled: true,
          accounts: [{ slug: "_default", alias: "instagram.com", source_url: null, source_label: "Chrome", captured_at_ms: Date.now() - 700 * hour, cookie_count: 11, last_used_at_ms: null }],
        },
      },
    },
  },
  cookies_health: {
    fresh_days: 7,
    expire_days: 30,
    items: [
      { domain: "youtube.com", slug: "_default", status: "fresh", age_days: 1, expires_in_days: 40, cookie_count: 24 },
      { domain: "instagram.com", slug: "_default", status: "aging", age_days: 29, expires_in_days: 3, cookie_count: 11 },
    ],
  },
  channels_list: [
    { id: "c1", url: "https://www.youtube.com/@sample-1", title: "Northbank Engineering", added_at_ms: 0, last_checked_ms: Date.now() - 2 * hour, enabled: true, auto_download: true, interval_minutes: 60 },
    { id: "c2", url: "https://www.youtube.com/@sample-2", title: "Studio Farolillo", added_at_ms: 0, last_checked_ms: null, enabled: false, auto_download: false, interval_minutes: 240 },
  ],
  tool_keys_kinds: [
    { id: "ollama", name: "Ollama", base_url: "http://localhost:11434/v1", balance: false, env: "", needs_key: false, base_url_editable: true },
    { id: "openai", name: "OpenAI", base_url: "https://api.openai.com/v1", balance: false, env: "OPENAI_API_KEY", needs_key: true, base_url_editable: false },
  ],
  ai_get_config: { provider: "local", kind: "ollama", model: "llama3.1", local_base_url: "http://localhost:11434/v1", has_openai_key: false, has_anthropic_key: false },
  ai_history_list: [{ id: 1, kind: "summary", url: "https://vimeo.com/000000002", title: "Paper mill, a short documentary", content: "A family mill keeps making paper by hand.", created_at_ms: 0 }],
  browser_extension_status: [
    { browser: "chrome", supported: true, bundled_version: "0.4.5", installable: true, install_hint_key: "", store_url: null },
    { browser: "firefox", supported: true, bundled_version: "0.4.5", installable: true, install_hint_key: "", store_url: null },
  ],
  list_rules: [
    { enabled: true, name: "Lectures in their own folder", when: { HostIs: { value: "youtube.com" } }, then: { output_dir: "D:\\Media\\Lectures", quality: "1080p", audio_only: false } },
    { enabled: false, name: "Music as audio", when: { UrlContains: { value: "soundcloud" } }, then: { output_dir: null, quality: null, audio_only: true } },
  ],
  content_store_stats: { objects: 0, bytes_on_disk: 0, bytes_without_dedupe: 0, savings_measurable: false },
  get_portable_info: { is_portable: false, data_dir: null, macos_webview_notice: false },
  get_bridge_info: { enabled: true, port: 49152, token: "sample-pairing-value", url: "http://127.0.0.1:49152" },
};

/** The same commands with nothing saved yet. */
export const emptySettingsCommands = {
  cookies_list: { cookies_dir: "", registry: { buckets: {} } },
  cookies_health: { fresh_days: 7, expire_days: 30, items: [] },
  channels_list: [],
  tool_keys_kinds: [],
  ai_get_config: { provider: "none", kind: "none", model: "", local_base_url: "", has_openai_key: false, has_anthropic_key: false },
  ai_history_list: [],
  browser_extension_status: [],
  list_rules: [],
};
