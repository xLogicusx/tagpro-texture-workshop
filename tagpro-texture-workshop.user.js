// ==UserScript==
// @name         TagPro Texture Workshop
// @namespace    https://github.com/xLogicusx/tagpro-texture-workshop
// @description  Interactive RPG-inventory-style custom texture pack builder
// @author       Logicus
// @version      2.1.1.2
// @license      MIT
// @match        https://tagpro.koalabeast.com
// @match        https://tagpro.koalabeast.com/*
// @exclude      https://tagpro.koalabeast.com/game
// @exclude      https://tagpro.koalabeast.com/game#*
// @grant        GM_xmlhttpRequest
// @connect      catbox.moe
// @connect      files.catbox.moe
// @connect      imgur.com
// @connect      api.imgur.com
// @connect      freeimage.host
// @connect      iili.io
// @downloadURL https://update.greasyfork.org/scripts/610441/TagPro%20Texture%20Workshop.user.js
// @updateURL https://update.greasyfork.org/scripts/610441/TagPro%20Texture%20Workshop.meta.js
// ==/UserScript==

(function() {
    'use strict';
    const isLiveGameRoute = () => /^\/game(?:$|[/?#])/.test(window.location.pathname);
    if (window.self !== window.top || isLiveGameRoute()) return;
    /* global CompressionStream, DecompressionStream */

    // =========================================================================
    // 1. CONFIG & CONSTANTS
    // =========================================================================
    const Config = {
        VERSION: '2.1.1.2',
        TILE_SIZE: 40,
        COLS: 16,
        ROWS: 11,
        MAX_HISTORY: 40,
        STORAGE_KEY: 'tp_rpg_mixer_state_v1',
        RESET_PREFS_KEY: 'tp_rpg_mixer_reset_prefs_v1',
        PRESETS_KEY: 'tp_rpg_mixer_presets_v1',
        PRESETS_SIZE_KEY: 'tp_rpg_mixer_presets_size_v1',
        PRESET_GROUPS_KEY: 'tp_rpg_mixer_preset_groups_v1',
        PRESET_BINS_KEY: 'tp_rpg_mixer_preset_bins_v1',
        URL_CACHE_KEY: 'tp_rpg_mixer_url_cache_v1',
        EXTRA_MANIFEST_KEY: 'tp_rpg_mixer_extra_manifest_v1',
        EXTRA_MANIFEST_TTL_MS: 7 * 24 * 60 * 60 * 1000,
        PREVIEW_OPEN_KEY: 'tp_rpg_mixer_preview_open_v1',
        PREVIEW_BG_KEY: 'tp_rpg_mixer_preview_bg_v1',
        BALL_RESET_SEEN_KEY: 'tp_rpg_mixer_ball_reset_seen_v1',
        STAMP_DRAWER_WIDTH_KEY: 'tp_rpg_mixer_stamp_drawer_w_v1',
        STAMP_DRAWER_TOP_KEY: 'tp_rpg_mixer_stamp_drawer_top_v1',
        SAMPLE_HIDDEN_KEY: 'tp_rpg_mixer_hide_samples_v1',
        SAMPLE_GROUP_NAME: 'Samples',
        SAMPLE_PRESETS: [
            {
                sampleId: 'violetta',
                name: 'Violetta',
                group: 'Samples',
                code: 'TPB3:PcuxEcIgGAbQ74ck5DwtvLNVG1u1yhbZgUNEwyUBBNzBETwbt3IDK4fQzte_8va6P54fV9McUupryn6Udgw-ZilZhSbFxl2owGlQmQRSULEfDM0QotE2We-OKvY0QXI2mBiU7vm_TXGI1uvODPbcZVANRowxzgte8qoQJQlOS1rRmlWLN1p8jwSIaoMWnLa0oz2AHw'
            },
            {
                sampleId: 'cybergrid',
                name: 'Cyber Grid',
                group: 'Samples',
                code: 'TPB3:FcmxDcIwEEDRf_bZQRE0jEDNAuxATR85RIqCwylBIAoWYA0WYAdaGoZgjiBe-8L99b6t7fkogiywYZ_asT32dTV0LnKpN2frRUn52klJqvJo9k9RmkN1QvBOwDtU5hrxBCIFpWRhu8NIfKeVmz7N0gmziIo69aoaFH4'
            },
            {
                sampleId: 'cybergriddark',
                name: 'Cyber Grid (dark)',
                group: 'Samples',
                code: 'TPB3:Fci7DcIwFAXQ-z4OEiIgGuqUUDIDBQ2sgGScIJyv49BkAmZioMwRlOpIx-wv47OI2TX6PDvmNlYnQylCLJwffNcuwwm6cx_LntYYWh-KGKyrSOGaceFV2w8IwkIbSqkRhsAoQ7Fi7H74okYAAbg98IbDNB8Y07xlonsCJWUVUTEC_AE'
            },
            {
                sampleId: 'sunsetcoral',
                name: 'Sunset Coral',
                group: 'Samples',
                code: 'TPB3:Y-253L1tPjeP5u6ZLIxcDMn5RYk5OZnpGSVMbAyWpjkFWVmMzAxGJtmMrBA5BkYGJiZmBhZGHkZeZjYGZgZWBjYGdgYuxlwmBpk4hhyGF1lOHowMDAwhCQxfNjZLJZ6sCpdgYmTgYGNgZmRmYmZmYmFiZWJgAAA'
            },
            {
                sampleId: 'mintfrost',
                name: 'Mint Frost',
                group: 'Samples',
                code: 'TPB3:AAWKzYi6gMGmrQsEAQsAY2Ftc3BwbGlnaHQCBgA5eGVqbjkBBABjbXlrAQQAZmxhdAABAAICAgAEAQwDBgADAAUABgAHAAoBbQIAHGAAbgAu2KdEAQAAAFRiAI7w2BhhLaiOGAIBAAgDAAMBAwIDAAA'
            },
            {
                sampleId: 'royalvelvet',
                name: 'Royal Velvet',
                group: 'Samples',
                code: 'TPB3:BcE9CsIwGAbg98tPK8VOgoM49wAiCJ5BHEScHAwx1ZD-hKQVF2-gR_Ag3sFzuLs7-Dzyvlm2xeFW_F4JjVD3UVcm6t6fgjpa03SRJSgvZ7fQlMMHo220bXNUwZFAWamOOGZzRxliY70JXmkHAmccgoaUcwaORAhIpMioZpjuEOBWnzUB2O7xfHzH6lq-J4wwSCFJMsmFEFIkDPgD'
            }
        ],
        CUSTOM_SLUG: '__custom_import__',
        CUSTOM_EXTRA_PREFIX: '__custom_url__:',

        SLUG_MAP: {
            'Flat (Bug)': 'flatbug',
            'Element+': 'element',
            'Sketch+': 'sketch'
        },

        SINGLE_TILE_NAMES: {
            '12,0': 'Spike', '13,0': 'Gravity Well (Center Tile)', '14,0': 'Red Ball', '15,0': 'Blue Ball',
            '12,1': 'Bomb (Active)', '13,1': 'Yellow Flag', '14,1': 'Red Flag', '15,1': 'Blue Flag',
            '12,2': 'Bomb (Cooldown)', '13,2': 'Yellow Flag (Taken)', '14,2': 'Red Flag (Taken)', '15,2': 'Blue Flag (Taken)',
            '12,3': 'Gate (Inactive)', '13,3': 'Green Gate', '14,3': 'Red Gate', '15,3': 'Blue Gate',
            '12,4': 'Juke Juice Power-Up', '13,4': 'Standard Floor Tile', '14,4': 'Red Speed Tile', '15,4': 'Blue Speed Tile',
            '12,5': 'Rolling Bomb Power-Up', '13,5': 'Neutral Speed Tile', '14,5': 'Red Endzone', '15,5': 'Blue Endzone',
            '12,6': 'TagPro Power-Up', '13,6': 'Button', '14,6': 'Neutral Potato', '15,6': 'Neutral Potato (Taken)',
            '12,7': 'Top Speed Power-Up', '13,7': 'Unused (Row 8, Col 14)', '14,7': 'Red Potato', '15,7': 'Red Potato (Taken)',
            '12,8': 'Power-Up (Cooldown)', '13,8': 'Unused (Row 9, Col 14)', '14,8': 'Blue Potato', '15,8': 'Blue Potato (Taken)',
            '12,9': 'Mars Ball (Top-Left)', '13,9': 'Mars Ball (Top-Right)', '14,9': 'Unused (Row 10, Col 15)', '15,9': 'Unused (Row 10, Col 16)',
            '12,10': 'Mars Ball (Bottom-Left)', '13,10': 'Mars Ball (Bottom-Right)', '14,10': 'Unused (Row 11, Col 15)', '15,10': 'Unused (Row 11, Col 16)'
        },

        EXACT_GROUPS: [
            {
                id: 'walls',
                name: 'Wall Tiles',
                cells: Array.from({ length: 11 * 12 }, (_, i) => [i % 12, Math.floor(i / 12)])
            },
            { id: 'spike', name: 'Spike', cells: [[12, 0]] },
            { id: 'gravity_well', name: 'Gravity Well (Center Tile)', cells: [[13, 0]] },
            { id: 'balls', name: 'Red & Blue Balls', cells: [[14, 0], [15, 0]] },
            { id: 'bomb', name: 'Bomb', cells: [[12, 1], [12, 2]] },
            { id: 'flags', name: 'Flags', cells: [[13, 1], [14, 1], [15, 1], [13, 2], [14, 2], [15, 2]] },
            { id: 'gates', name: 'Gates', cells: [[12, 3], [13, 3], [14, 3], [15, 3]] },
            { id: 'powerups', name: 'Power-Ups', cells: [[12, 4], [12, 5], [12, 6], [12, 7], [12, 8]] },
            { id: 'floor_speed_endzones', name: 'Floor Tiles', cells: [[13, 4], [14, 4], [15, 4], [13, 5], [14, 5], [15, 5]] },
            { id: 'button', name: 'Button', cells: [[13, 6]] },
            { id: 'potato', name: 'Potatoes', cells: [[14, 6], [15, 6], [14, 7], [15, 7], [14, 8], [15, 8]] },
            { id: 'mars_ball', name: 'Mars Ball', cells: [[12, 9], [13, 9], [12, 10], [13, 10]] },
            { id: 'misc', name: 'Unused / Extra Slots', cells: [[13, 7], [13, 8], [14, 9], [15, 9], [14, 10], [15, 10]] }
        ],

        ANIMATED_GROUPS: [
            {
                id: 'portals',
                name: 'Portals',
                items: [
                    { file: 'portal.png', label: 'Neutral Portal', short: 'Neutral', formLabel: 'Portal' },
                    { file: 'portalred.png', label: 'Red Portal', short: 'Red', formLabel: 'Portal (Red)' },
                    { file: 'portalblue.png', label: 'Blue Portal', short: 'Blue', formLabel: 'Portal (Blue)' }
                ]
            },
            {
                id: 'boosts',
                name: 'Boosts',
                items: [
                    { file: 'speedpad.png', label: 'Neutral Boost', short: 'Neutral', formLabel: 'Speedpad' },
                    { file: 'speedpadred.png', label: 'Red Boost', short: 'Red', formLabel: 'Speedpad (Red)' },
                    { file: 'speedpadblue.png', label: 'Blue Boost', short: 'Blue', formLabel: 'Speedpad (Blue)' }
                ]
            }
        ],

        STATIC_EXTRAS: [
            { file: 'splats.png', label: 'Splats', formLabel: 'Splats' },
            {
                file: 'gravitywell.png',
                label: 'Gravity Well Vortex',
                formLabel: 'Gravity Well',
                badge: 'Unused in-game',
                legacyNote: 'TagPro now renders the Gravity Well swirl using dynamic black particles rather than gravitywell.png (only the center tile in tiles.png is still drawn in-game).'
            }
        ],

        EXPECTED_DIMENSIONS: {
            'tiles.png': { w: 640, h: 440 },
            'portal.png': { w: 200, h: 40 },
            'portalred.png': { w: 200, h: 40 },
            'portalblue.png': { w: 200, h: 40 },
            'speedpad.png': { w: 200, h: 40 },
            'speedpadred.png': { w: 200, h: 40 },
            'speedpadblue.png': { w: 200, h: 40 },
            'splats.png': { w: 840, h: 240 },
            'gravitywell.png': { w: 40, h: 40 }
        },

        get ALL_EXTRA_ITEMS() {
            return [...this.ANIMATED_GROUPS.flatMap(g => g.items), ...this.STATIC_EXTRAS];
        }
    };

    const cellToGroup = new Map();
    Config.EXACT_GROUPS.forEach(g => g.cells.forEach(([x, y]) => cellToGroup.set(`${x},${y}`, g)));

    // =========================================================================
    // 2. SHARED APPLICATION STATE
    // =========================================================================
    const State = {
        packs: [],
        basePackIndex: 0,
        cellAssignments: {},
        extraAssignments: {},
        customBaselineExtras: {},
        presetBaseline: null,
        recolorMeta: {},
        recolorDrafts: {},
        liveExtraCanvases: {},
        hoveredCell: null,
        hoveredAnimInfo: null,
        previewHoveredTarget: null,
        isShiftHeld: false,
        isAltHeld: false,

        clearCellRecolor(x, y) {
            delete this.recolorMeta[`cell:${x},${y}`];
        },

        clearExtraRecolor(file) {
            delete this.recolorMeta[`extra:${file}`];
        },

        pruneRecolorMeta() {
            for (const key of Object.keys(this.recolorMeta)) {
                if (key.startsWith('cell:')) {
                    const cellKey = key.slice(5);
                    if (!this.isCellCustom(this.cellAssignments[cellKey])) {
                        delete this.recolorMeta[key];
                    }
                } else if (key.startsWith('extra:')) {
                    const file = key.slice(6);
                    if (!this.isLocalDataUrl(this.extraAssignments[file])) {
                        delete this.recolorMeta[key];
                    }
                }
            }
        },

        get basePack() {
            return this.packs[this.basePackIndex];
        },

        get activeBaselineName() {
            return this.presetBaseline?.name || this.basePack?.name || 'Base pack';
        },

        isCustomUrlAssignment(val) {
            return typeof val === 'string' && val.length > 0;
        },

        isExtraModified(file) {
            const assigned = this.extraAssignments[file] ?? null;
            const base = this.basePack;
            if (!base) return false;
            if (base.slug === Config.CUSTOM_SLUG) {
                const baseline = file in this.customBaselineExtras ? this.customBaselineExtras[file] : null;
                return assigned !== baseline;
            }
            const baseHasFile = Boolean(base.extras?.[file]);
            return baseHasFile ? assigned !== this.basePackIndex : assigned !== null;
        },

        isCellCustom(val) {
            return typeof val === 'string' && val.startsWith('data:');
        },

        isTilesModified() {
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    if (this.cellAssignments[`${x},${y}`] !== this.basePackIndex) return true;
                }
            }
            return false;
        },

        isLocalDataUrl(val) {
            return typeof val === 'string' && val.startsWith('data:');
        },

        getModifiedLocalExtras() {
            return Config.ALL_EXTRA_ITEMS.filter(it => this.isLocalDataUrl(this.extraAssignments[it.file]));
        },

        isAnythingModified() {
            if (this.isTilesModified()) return true;
            return Config.ALL_EXTRA_ITEMS.some(it => this.isExtraModified(it.file));
        }
    };

    // =========================================================================
    // 3. ZIP BUILDER
    // =========================================================================
    const ZipBuilder = (() => {
        const crcTable = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
            crcTable[i] = c;
        }

        function crc32(bytes) {
            let crc = 0xffffffff;
            for (let i = 0; i < bytes.length; i++) {
                crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
            }
            return (crc ^ 0xffffffff) >>> 0;
        }

        async function build(files) {
            const encoder = new TextEncoder();
            const parts = [];
            const centralDir = [];
            let offset = 0;

            for (const f of files) {
                const nameBytes = encoder.encode(f.filename);
                const data = new Uint8Array(await f.blob.arrayBuffer());
                const crc = crc32(data);

                const local = new ArrayBuffer(30 + nameBytes.length);
                const lv = new DataView(local);
                lv.setUint32(0, 0x04034b50, true);
                lv.setUint16(4, 20, true);
                lv.setUint16(12, 0x0021, true);
                lv.setUint32(14, crc, true);
                lv.setUint32(18, data.length, true);
                lv.setUint32(22, data.length, true);
                lv.setUint16(26, nameBytes.length, true);
                new Uint8Array(local, 30).set(nameBytes);

                const cd = new ArrayBuffer(46 + nameBytes.length);
                const cv = new DataView(cd);
                cv.setUint32(0, 0x02014b50, true);
                cv.setUint16(4, 20, true);
                cv.setUint16(6, 20, true);
                cv.setUint16(14, 0x0021, true);
                cv.setUint32(16, crc, true);
                cv.setUint32(20, data.length, true);
                cv.setUint32(24, data.length, true);
                cv.setUint16(28, nameBytes.length, true);
                cv.setUint32(42, offset, true);
                new Uint8Array(cd, 46).set(nameBytes);

                parts.push(local, data);
                centralDir.push(cd);
                offset += local.byteLength + data.length;
            }

            const cdSize = centralDir.reduce((sum, b) => sum + b.byteLength, 0);
            const eocd = new ArrayBuffer(22);
            const ev = new DataView(eocd);
            ev.setUint32(0, 0x06054b50, true);
            ev.setUint16(8, files.length, true);
            ev.setUint16(10, files.length, true);
            ev.setUint32(12, cdSize, true);
            ev.setUint32(16, offset, true);

            return new Blob([...parts, ...centralDir, eocd], { type: 'application/zip' });
        }

        return { build };
    })();

    // =========================================================================
    // 4. IMAGE LOADER & DISCOVERY
    // =========================================================================
    const ImageLoader = (() => {
        const externalCache = new Map();

        function getPackSlug(name) {
            return Config.SLUG_MAP[name] || name.toLowerCase().replace(/[^a-z0-9]/g, '');
        }

        function fetchImageViaGM(url) {
            if (typeof GM_xmlhttpRequest !== 'function' || !/^https?:\/\//i.test(url)) {
                return Promise.resolve(null);
            }
            return new Promise(resolve => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url,
                    responseType: 'arraybuffer',
                    timeout: 8000,
                    onload: res => {
                        if (res.status < 200 || res.status >= 300 || !res.response) {
                            resolve(null);
                            return;
                        }
                        try {
                            const bytes = new Uint8Array(res.response);
                            if (!bytes.length) { resolve(null); return; }
                            let bin = '';
                            const chunk = 0x8000;
                            for (let i = 0; i < bytes.length; i += chunk) {
                                bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
                            }
                            const img = new Image();
                            img.onload = async () => {
                                if (typeof img.decode === 'function') {
                                    try { await img.decode(); } catch (_) {}
                                }
                                resolve(img.naturalWidth > 0 ? img : null);
                            };
                            img.onerror = () => resolve(null);
                            img.src = 'data:image/png;base64,' + btoa(bin);
                        } catch (_) {
                            resolve(null);
                        }
                    },
                    onerror: () => resolve(null),
                    ontimeout: () => resolve(null)
                });
            });
        }

        function loadExternalCORS(url) {
            if (!url) return Promise.resolve(null);
            if (externalCache.has(url)) return externalCache.get(url);

            const isData = typeof url === 'string' && url.startsWith('data:');
            const isSameOrigin = typeof url === 'string' && (url.startsWith('/') || url.startsWith(window.location.origin));
            const isDirectHost = typeof url === 'string' && /^https:\/\/(?:files\.catbox\.moe|(?:[a-z0-9-]+\.)?qu\.ax)\//i.test(url);

            const p = new Promise(async resolve => {
                if (isDirectHost && typeof GM_xmlhttpRequest === 'function') {
                    const gmImg = await fetchImageViaGM(url);
                    if (gmImg) {
                        resolve(gmImg);
                        return;
                    }
                }

                let settled = false;
                let fallbackStarted = false;
                const finish = res => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    if (!res) externalCache.delete(url);
                    resolve(res);
                };

                const tryFallbackOrFail = async () => {
                    if (settled || fallbackStarted) return;
                    fallbackStarted = true;
                    clearTimeout(timer);
                    if (!isData && !isSameOrigin) {
                        const gmImg = await fetchImageViaGM(url);
                        if (gmImg) {
                            finish(gmImg);
                            return;
                        }
                        if (typeof Storage !== 'undefined' && Storage.removeCachedUrl) {
                            Storage.removeCachedUrl(url);
                        }
                    }
                    finish(null);
                };

                const timer = setTimeout(() => { tryFallbackOrFail(); }, isData ? 1200 : 1500);

                const img = new Image();
                if (!isData) img.crossOrigin = 'anonymous';
                img.onload = async () => {
                    if (typeof img.decode === 'function') {
                        try { await img.decode(); } catch (_) {}
                    }
                    if (img.naturalWidth > 0) finish(img);
                    else tryFallbackOrFail();
                };
                img.onerror = () => { tryFallbackOrFail(); };
                img.src = url;
            });
            externalCache.set(url, p);
            return p;
        }

        function evictExternalCache(url) {
            if (url) externalCache.delete(url);
        }

        function checkFileDimensions(fileName, img) {
            const exp = Config.EXPECTED_DIMENSIONS[fileName];
            if (!exp || !img) return { ok: true };
            if (img.naturalWidth !== exp.w || img.naturalHeight !== exp.h) {
                return {
                    ok: false,
                    message: `"${fileName}" expects ${exp.w}×${exp.h}px, but this image is ${img.naturalWidth}×${img.naturalHeight}px.`
                };
            }
            return { ok: true };
        }

        function loadLocalImageFile(file) {
            return new Promise(resolve => {
                if (!file || !file.type.startsWith('image/')) {
                    resolve({ ok: false, error: 'Please choose a valid PNG or image file.' });
                    return;
                }
                const reader = new FileReader();
                reader.onload = async () => {
                    const dataUrl = String(reader.result || '');
                    const img = await loadExternalCORS(dataUrl);
                    if (!img) {
                        resolve({ ok: false, error: 'Could not read image data from file.' });
                        return;
                    }
                    resolve({ ok: true, img, dataUrl, fileName: file.name });
                };
                reader.onerror = () => resolve({ ok: false, error: 'Failed to read local file.' });
                reader.readAsDataURL(file);
            });
        }

        function loadPackImage(pack) {
            if (!pack) return Promise.resolve(null);
            if (pack.img && pack.img.complete && pack.img.naturalWidth > 0) {
                return Promise.resolve(pack.img);
            }
            if (!pack.imgPromise) {
                pack.imgPromise = new Promise(resolve => {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = async () => {
                        if (typeof img.decode === 'function') {
                            try { await img.decode(); } catch (_) {}
                        }
                        pack.img = img;
                        resolve(img);
                    };
                    img.onerror = () => { pack.imgPromise = null; resolve(null); };
                    img.src = pack.url;
                });
            }
            return pack.imgPromise;
        }

        let extraManifestCache = null;

        function getExtraManifest() {
            if (extraManifestCache) return extraManifestCache;
            try {
                const raw = localStorage.getItem(Config.EXTRA_MANIFEST_KEY);
                const parsed = raw ? JSON.parse(raw) : {};
                extraManifestCache = (parsed && typeof parsed === 'object') ? parsed : {};
            } catch (_) {
                extraManifestCache = {};
            }
            return extraManifestCache;
        }

        function setExtraManifestEntry(slug, file, exists) {
            if (!slug || slug === Config.CUSTOM_SLUG) return;
            const manifest = getExtraManifest();
            if (!manifest[slug] || typeof manifest[slug] !== 'object') manifest[slug] = {};
            manifest[slug][file] = { exists: Boolean(exists), ts: Date.now() };
            try {
                localStorage.setItem(Config.EXTRA_MANIFEST_KEY, JSON.stringify(manifest));
            } catch (_) {}
        }

        function loadExtraImage(pack, file) {
            if (!pack) return Promise.resolve(null);
            if (file in pack.extras) return Promise.resolve(pack.extras[file]);
            if (pack.slug === Config.CUSTOM_SLUG) {
                pack.extras[file] = null;
                return Promise.resolve(null);
            }

            const cached = getExtraManifest()[pack.slug]?.[file];
            if (cached && (Date.now() - cached.ts) < Config.EXTRA_MANIFEST_TTL_MS && !cached.exists) {
                pack.extras[file] = null;
                return Promise.resolve(null);
            }

            if (!pack.extraPromises) pack.extraPromises = {};
            if (!pack.extraPromises[file]) {
                pack.extraPromises[file] = new Promise(resolve => {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = () => {
                        pack.extras[file] = img;
                        setExtraManifestEntry(pack.slug, file, true);
                        resolve(img);
                    };
                    img.onerror = () => {
                        pack.extras[file] = null;
                        setExtraManifestEntry(pack.slug, file, false);
                        resolve(null);
                    };
                    img.src = `/textures/${pack.slug}/${file}`;
                });
            }
            return pack.extraPromises[file];
        }

        async function resolveExtraAssignment(file) {
            const val = State.extraAssignments[file] ?? null;
            if (val === null) {
                return { img: null, url: '', sourceName: 'Default (TagPro Vanilla)' };
            }
            if (State.isCustomUrlAssignment(val)) {
                const img = await loadExternalCORS(val);
                const isRecolored = Boolean(State.recolorMeta[`extra:${file}`]);
                return { img, url: img ? img.src : '', sourceName: isRecolored ? 'Recolored' : (State.isLocalDataUrl(val) ? 'Local File' : 'Custom URL') };
            }
            const pack = State.packs[val];
            if (!pack) return { img: null, url: '', sourceName: 'Default (TagPro Vanilla)' };
            const img = await loadExtraImage(pack, file);
            return { img, url: img ? img.src : '', sourceName: pack.name };
        }

        let texturesFramePromise = null;

        function getTexturesDoc() {
            if (window.location.pathname.startsWith('/textures')) {
                return Promise.resolve(document);
            }
            if (texturesFramePromise) return texturesFramePromise;

            texturesFramePromise = new Promise(resolve => {
                const frame = document.createElement('iframe');
                frame.id = 'tp-rpg-textures-bridge';
                frame.src = '/textures';
                Object.assign(frame.style, {
                    position: 'fixed',
                    left: '-9999px',
                    top: '-9999px',
                    width: '1024px',
                    height: '768px',
                    opacity: '0',
                    pointerEvents: 'none',
                    border: 'none'
                });
                document.body.appendChild(frame);

                const deadline = Date.now() + 10000;
                const poll = () => {
                    try {
                        const doc = frame.contentDocument;
                        const root = doc?.querySelector('#root, main') || doc?.body;
                        const ready = root && Array.from(root.querySelectorAll('h1, h2, h3'))
                        .some(h => h.textContent.trim().toLowerCase().includes('texture pack'));
                        const hasPacksOrForm = Boolean(
                            root?.querySelector('img[src*="/tiles.png"], canvas, input[type="text"]')
                        );
                        if (ready && hasPacksOrForm) {
                            resolve(doc);
                            return;
                        }
                    } catch (_) {}
                    if (Date.now() > deadline) {
                        resolve(frame.contentDocument || document);
                        return;
                    }
                    setTimeout(poll, 120);
                };
                frame.addEventListener('load', () => setTimeout(poll, 100));
                setTimeout(poll, 200);
            });
            return texturesFramePromise;
        }

        function discoverPacksFromPage(targetDoc = document) {
            const found = new Map();
            const appRoot = targetDoc.querySelector('#root, main') || targetDoc.body;
            if (!appRoot) return [];

            appRoot.querySelectorAll('canvas, img').forEach(el => {
                if (el.closest('header, nav, [role="dialog"], #tp-mixer-backdrop, #tp-rpg-mixer-btn')) return;
                if (el.tagName === 'IMG' && el.src.includes('/tiles.png')) return;

                let card = el.parentElement;
                for (let i = 0; i < 4 && card && card !== appRoot; i++) {
                    const text = card.innerText || '';
                    if (text.includes('by ')) {
                        const lines = text.split('\n').map(l => l.trim()).filter(l => l && !/^\d+$/.test(l));
                        const byIndex = lines.findIndex(l => l.startsWith('by '));
                        if (byIndex >= 1 && lines.length <= 8) {
                            const name = lines[byIndex - 1];
                            const slug = getPackSlug(name);
                            if (!found.has(slug)) {
                                found.set(slug, {
                                    name,
                                    slug,
                                    url: `/textures/${slug}/tiles.png`,
                                    img: null,
                                    extras: {}
                                });
                            }
                        }
                        break;
                    }
                    card = card.parentElement;
                }
            });

            return Array.from(found.values());
        }

        async function uploadBlobToHost(blob, filename, onStatus = null, onUpgrade = null) {
            if (typeof GM_xmlhttpRequest !== 'function') {
                return { ok: false, error: 'Auto-upload requires Tampermonkey/Violentmonkey GM_xmlhttpRequest.' };
            }
            if (!blob) {
                return { ok: false, error: 'Could not read image data for ' + filename + '.' };
            }

            const kb = Math.max(1, Math.round(blob.size / 1024));
            const fileObj = new File([blob], filename, { type: 'image/png' });
            const startTs = Date.now();
            let hedgeActive = false;
            let primarySettled = false;

            const tickTimer = setInterval(() => {
                if (primarySettled || !onStatus) return;
                const sec = Math.floor((Date.now() - startTs) / 1000);
                if (sec < 1) return;
                if (hedgeActive) {
                    onStatus('Catbox slow — racing backup hosts for ' + filename + ' (' + kb + ' KB) • ' + sec + 's...');
                } else {
                    const phaseTag = sec >= 4 ? ' — Catbox processing...' : '...';
                    onStatus('Uploading ' + filename + ' (' + kb + ' KB) • ' + sec + 's' + phaseTag);
                }
            }, 1000);

            const catboxPromise = new Promise(resolve => {
                const form = new FormData();
                form.append('reqtype', 'fileupload');
                form.append('fileToUpload', fileObj, filename);

                GM_xmlhttpRequest({
                    method: 'POST',
                    url: ['https:/', 'catbox.moe', 'user', 'api.php'].join('/'),
                    data: form,
                    timeout: 35000,
                    onload: res => {
                        const url = String(res.responseText || '').trim();
                        if (res.status >= 200 && res.status < 300 && /^https:\/\/files\.catbox\.moe\/.+\.png$/i.test(url)) {
                            resolve({ ok: true, host: 'catbox', url });
                        } else {
                            resolve({ ok: false, error: 'Catbox HTTP ' + res.status + (url ? ': ' + url.slice(0, 80) : '') });
                        }
                    },
                    onerror: err => resolve({ ok: false, error: 'Catbox network error' + (err?.status ? ' (' + err.status + ')' : '') }),
                    ontimeout: () => resolve({ ok: false, error: 'Catbox timed out (35s)' })
                });
            });

            const startBackupRace = () => {
                hedgeActive = true;
                if (onStatus && !primarySettled) {
                    onStatus('Catbox slow — racing backup hosts for ' + filename + ' (' + kb + ' KB)...');
                }

                const imgurReq = new Promise(resolve => {
                    const form = new FormData();
                    form.append('image', fileObj, filename);
                    form.append('type', 'file');

                    GM_xmlhttpRequest({
                        method: 'POST',
                        url: ['https:/', 'api.imgur.com', '3', 'image'].join('/'),
                        headers: { Authorization: 'Client-ID 546c25a59c58ad7' },
                        data: form,
                        timeout: 14000,
                        onload: res => {
                            try {
                                const json = JSON.parse(String(res.responseText || '{}'));
                                const link = String(json?.data?.link || '').replace(/^http:\/\//i, ['https:/', ''].join('/'));
                                if (json?.success && /^https:\/\/i\.imgur\.com\/.+\.png$/i.test(link)) {
                                    resolve({ ok: true, host: 'imgur', url: link });
                                    return;
                                }
                            } catch (_) {}
                            resolve({ ok: false, error: 'Imgur HTTP ' + res.status });
                        },
                        onerror: () => resolve({ ok: false, error: 'Imgur network error' }),
                        ontimeout: () => resolve({ ok: false, error: 'Imgur timed out' })
                    });
                });

                const freeimageReq = (async () => {
                    const bytes = new Uint8Array(await blob.arrayBuffer());
                    let bin = '';
                    const chunk = 0x8000;
                    for (let i = 0; i < bytes.length; i += chunk) {
                        bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
                    }
                    const b64 = btoa(bin);
                    return new Promise(resolve => {
                        const form = new FormData();
                        form.append('key', '6d207e02198a847aa98d0a2a901485a5');
                        form.append('action', 'upload');
                        form.append('source', b64);
                        form.append('format', 'json');

                        GM_xmlhttpRequest({
                            method: 'POST',
                            url: ['https:/', 'freeimage.host', 'api', '1', 'upload'].join('/'),
                            data: form,
                            timeout: 14000,
                            onload: res => {
                                try {
                                    const json = JSON.parse(String(res.responseText || '{}'));
                                    const link = String(json?.image?.url || '').replace(/^http:\/\//i, ['https:/', ''].join('/'));
                                    if (json?.status_code === 200 && /^https:\/\/.+\.(?:png|webp)$/i.test(link)) {
                                        resolve({ ok: true, host: 'freeimage', url: link });
                                        return;
                                    }
                                } catch (_) {}
                                resolve({ ok: false, error: 'Freeimage HTTP ' + res.status });
                            },
                            onerror: () => resolve({ ok: false, error: 'Freeimage network error' }),
                            ontimeout: () => resolve({ ok: false, error: 'Freeimage timed out' })
                        });
                    });
                })();

                return new Promise(resolve => {
                    let settled = false;
                    const errs = [];
                    const checkDone = res => {
                        if (settled) return;
                        if (res.ok) {
                            settled = true;
                            resolve(res);
                            return;
                        }
                        errs.push(res.error);
                        if (errs.length >= 2) {
                            settled = true;
                            resolve({ ok: false, error: errs.join(' | ') });
                        }
                    };
                    imgurReq.then(checkDone);
                    freeimageReq.then(checkDone);
                });
            };

            return new Promise(resolve => {
                let backupStarted = false;
                let catboxDone = false;
                let backupDone = false;
                let catboxErr = '';
                let backupErr = '';

                const finishPrimary = res => {
                    if (primarySettled) return;
                    primarySettled = true;
                    clearInterval(tickTimer);
                    clearTimeout(hedgeTimer);
                    clearTimeout(hardCapTimer);
                    if (res.ok) console.info(`[Texture Workshop] Hosted ${filename} via ${res.host}:`, res.url);
                    resolve(res);
                };

                const hardCapTimer = setTimeout(() => {
                    finishPrimary({ ok: false, error: 'Upload timed out after 36s.' });
                }, 36000);

                catboxPromise.then(res => {
                    catboxDone = true;
                    if (res.ok) {
                        if (!primarySettled) {
                            finishPrimary(res);
                        } else if (typeof onUpgrade === 'function') {
                            onUpgrade(res.url);
                        }
                    } else {
                        catboxErr = res.error;
                        if (!backupStarted) {
                            launchBackup();
                        } else if (backupDone) {
                            finishPrimary({ ok: false, error: catboxErr + ' | ' + backupErr });
                        }
                    }
                });

                const launchBackup = () => {
                    if (backupStarted || primarySettled) return;
                    backupStarted = true;
                    startBackupRace().then(res => {
                        backupDone = true;
                        if (res.ok) {
                            finishPrimary(res);
                        } else {
                            backupErr = res.error;
                            if (catboxDone) {
                                finishPrimary({ ok: false, error: (catboxErr ? catboxErr + ' | ' : '') + backupErr });
                            }
                        }
                    });
                };

                const hedgeTimer = setTimeout(launchBackup, 5000);
            });
        }

        return { getTexturesDoc, loadExternalCORS, evictExternalCache, loadPackImage, loadExtraImage, resolveExtraAssignment, discoverPacksFromPage, checkFileDimensions, loadLocalImageFile, uploadBlobToHost };
    })();

    // =========================================================================
    // 5. SHARE CODEC (Binary TPB3 + Legacy TPB2 Decoder)
    // =========================================================================
    const ShareCodec = (() => {
        const HOST_PREFIXES = [
            { tag: 'cb:', prefix: ['https:/', 'files.catbox.moe', ''].join('/') },
            { tag: 'im:', prefix: ['https:/', 'https://imgur.com', ''].join('/') },
            { tag: 'fi:', prefix: ['https:/', 'iili.io', ''].join('/') }
        ];
        const shortenUrl = u => {
            if (typeof u !== 'string') return u;
            const clean = u.trim();
            for (const { tag, prefix } of HOST_PREFIXES) {
                if (clean.startsWith(prefix)) {
                    const file = clean.slice(prefix.length);
                    return tag + (file.endsWith('.png') ? file.slice(0, -4) : file);
                }
            }
            return clean;
        };
        const expandUrl = u => {
            if (typeof u !== 'string') return u;
            for (const { tag, prefix } of HOST_PREFIXES) {
                if (u.startsWith(tag)) {
                    const file = u.slice(tag.length);
                    return prefix + (file.includes('.') ? file : file + '.png');
                }
            }
            return u;
        };

        function bytesToBase64Url(bytes) {
            let bin = '';
            const chunk = 0x8000;
            for (let i = 0; i < bytes.length; i += chunk) {
                bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
            }
            return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        }

        function base64UrlToBytes(b64url) {
            let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            const bin = atob(b64);
            return Uint8Array.from(bin, c => c.charCodeAt(0));
        }

        async function deflateBytes(bytes) {
            if (typeof CompressionStream === 'undefined') return null;
            try {
                const cs = new CompressionStream('deflate-raw');
                const writer = cs.writable.getWriter();
                writer.write(bytes);
                writer.close();
                const comp = new Uint8Array(await new Response(cs.readable).arrayBuffer());
                if (comp.length >= bytes.length + 1 || (comp[0] & 0x06) === 0) {
                    const raw = new Uint8Array(bytes.length + 1);
                    raw[0] = 0x00;
                    raw.set(bytes, 1);
                    return raw;
                }
                return comp;
            } catch (_) {
                return null;
            }
        }

        async function inflateBytes(bytes) {
            if (bytes && bytes.length > 1 && bytes[0] === 0x00) {
                return bytes.subarray(1);
            }
            if (typeof DecompressionStream === 'undefined') return null;
            try {
                const ds = new DecompressionStream('deflate-raw');
                const writer = ds.writable.getWriter();
                writer.write(bytes);
                writer.close();
                return new Uint8Array(await new Response(ds.readable).arrayBuffer());
            } catch (_) {
                return null;
            }
        }

        function serializeSourceRef(val) {
            if (val === null || val === undefined) return null;
            if (State.isLocalDataUrl(val)) return '__local_unhosted__';
            if (State.isCustomUrlAssignment(val)) return `${Config.CUSTOM_EXTRA_PREFIX}${shortenUrl(val)}`;
            return State.packs[val]?.slug ?? null;
        }

        function expandSourceToken(tok) {
            if (typeof tok === 'string' && tok.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                return `${Config.CUSTOM_EXTRA_PREFIX}${expandUrl(tok.slice(Config.CUSTOM_EXTRA_PREFIX.length))}`;
            }
            return tok;
        }

        const NAME_6BIT_ALPHABET = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
        function encodeNameBytes(rawName) {
            const clean = (rawName || '').trim().slice(0, 127);
            if (!clean) return new Uint8Array([0]);
            let can6Bit = true;
            for (let i = 0; i < clean.length; i++) {
                if (NAME_6BIT_ALPHABET.indexOf(clean[i]) < 0) { can6Bit = false; break; }
            }
            if (can6Bit) {
                const packedLen = Math.ceil((clean.length * 6) / 8);
                const out = new Uint8Array(1 + packedLen);
                out[0] = 0x80 | clean.length; // high bit 1 = 6-bit packed
                let bitBuf = 0, bitCnt = 0, wIdx = 1;
                for (let i = 0; i < clean.length; i++) {
                    bitBuf |= (NAME_6BIT_ALPHABET.indexOf(clean[i]) & 0x3f) << bitCnt;
                    bitCnt += 6;
                    while (bitCnt >= 8) {
                        out[wIdx++] = bitBuf & 0xff;
                        bitBuf >>>= 8;
                        bitCnt -= 8;
                    }
                }
                if (bitCnt > 0) out[wIdx++] = bitBuf & 0xff;
                return out;
            }
            const utf8 = new TextEncoder().encode(clean).subarray(0, 127);
            const out = new Uint8Array(1 + utf8.length);
            out[0] = utf8.length; // high bit 0 = raw UTF-8
            out.set(utf8, 1);
            return out;
        }

        function decodeNameFromReader(r) {
            const hdr = r.u8();
            if (!hdr) return '';
            const is6Bit = Boolean(hdr & 0x80);
            const len = hdr & 0x7f;
            if (!is6Bit) {
                const bytes = new Uint8Array(len);
                for (let i = 0; i < len; i++) bytes[i] = r.u8();
                return new TextDecoder().decode(bytes);
            }
            const packedLen = Math.ceil((len * 6) / 8);
            let bitBuf = 0, bitCnt = 0, out = '';
            for (let i = 0; i < packedLen; i++) {
                bitBuf |= r.u8() << bitCnt;
                bitCnt += 8;
                while (bitCnt >= 6 && out.length < len) {
                    out += NAME_6BIT_ALPHABET[bitBuf & 0x3f] || '';
                    bitBuf >>>= 6;
                    bitCnt -= 6;
                }
            }
            return out;
        }

        function createBinWriter() {
            const buf = [];
            const enc = new TextEncoder();
            return {
                u8(v) { buf.push(v & 0xff); },
                i16(v) { const n = Math.max(-32768, Math.min(32767, Math.round(v))); buf.push(n & 0xff, (n >> 8) & 0xff); },
                u16(v) { const n = Math.max(0, Math.min(65535, Math.round(v))); buf.push(n & 0xff, (n >> 8) & 0xff); },
                packedName(s) {
                    const b = encodeNameBytes(s);
                    for (let i = 0; i < b.length; i++) buf.push(b[i]);
                },
                str(s) {
                    const b = enc.encode(s || '');
                    this.u16(b.length);
                    for (let i = 0; i < b.length; i++) buf.push(b[i]);
                },
                writeParams(p = {}) {
                    const h = Number(p.hue) || 0;
                    const s = p.sat !== undefined ? Number(p.sat) : 100;
                    const br = p.bright !== undefined ? Number(p.bright) : 100;
                    const c = p.contrast !== undefined ? Number(p.contrast) : 100;
                    const te = Boolean(p.tintEnabled);
                    const cm = Boolean(p.circleMask);
                    let mask = 0;
                    if (h !== 0) mask |= 1;
                    if (s !== 100) mask |= 2;
                    if (br !== 100) mask |= 4;
                    if (c !== 100) mask |= 8;
                    if (te) mask |= 16;
                    if (cm) mask |= 32;
                    this.u8(mask);
                    if (mask & 1) this.i16(h);
                    if (mask & 2) this.u16(s);
                    if (mask & 4) this.u16(br);
                    if (mask & 8) this.u16(c);
                    if (mask & 16) {
                        const hex = (p.tintColor || '#00e5ff').replace('#', '').padEnd(6, '0');
                        this.u8(parseInt(hex.slice(0, 2), 16) || 0);
                        this.u8(parseInt(hex.slice(2, 4), 16) || 0);
                        this.u8(parseInt(hex.slice(4, 6), 16) || 0);
                        this.u8(p.tintStrength !== undefined ? Number(p.tintStrength) : 60);
                    }
                    const ovMask = CanvasEngine.parseOverlayMask(p.overlayMode);
                    if (ovMask > 0) mask |= 64;
                    buf[buf.length - (mask & 1 ? 2 : 0) - (mask & 2 ? 2 : 0) - (mask & 4 ? 2 : 0) - (mask & 8 ? 2 : 0) - (mask & 16 ? 4 : 0) - (mask & 32 ? 1 : 0) - 1] = mask;
                    if (mask & 32) {
                        const cr = p.circleRadius !== undefined ? Number(p.circleRadius) : 19;
                        this.u8(Math.round(cr * 2));
                    }
                    if (mask & 64) {
                        const flags = (ovMask & 0x1f) | 0x20 | 0x40 | (p.overlayOutline ? 0x80 : 0);
                        this.u8(flags);
                        const patDefs = [
                            { id: 'grid', bit: 1 },
                            { id: 'cross', bit: 2 },
                            { id: 'diag', bit: 4 },
                            { id: 'dots', bit: 8 },
                            { id: 'deg30', bit: 16 }
                        ];
                        for (const pat of patDefs) {
                            if (!(ovMask & pat.bit)) continue;
                            const col = (p.overlayColors && p.overlayColors[pat.id]) || p.overlayColor || '#8c96a8';
                            const hex = col.replace('#', '').padEnd(6, '0');
                            this.u8(parseInt(hex.slice(0, 2), 16) || 0);
                            this.u8(parseInt(hex.slice(2, 4), 16) || 0);
                            this.u8(parseInt(hex.slice(4, 6), 16) || 0);
                            const patAlpha = (p.overlayAlphas && p.overlayAlphas[pat.id] !== undefined) ? Number(p.overlayAlphas[pat.id]) : (p.overlayAlpha !== undefined ? Number(p.overlayAlpha) : 38);
                            const patWidth = (p.overlayWidths && p.overlayWidths[pat.id] !== undefined) ? Number(p.overlayWidths[pat.id]) : (Number(p.overlayThickness) || 1);
                            const patDash = (p.overlayDashes && p.overlayDashes[pat.id] !== undefined) ? Number(p.overlayDashes[pat.id]) : 0;
                            this.u8((patAlpha & 0x7f) | (patDash > 0 ? 0x80 : 0));
                            this.u8(Math.round(patWidth * 2));
                            if (patDash > 0) this.u8(patDash);
                        }
                    }
                },
                toBytes() { return new Uint8Array(buf); }
            };
        }

        function createBinReader(bytes) {
            let pos = 0;
            const dec = new TextDecoder();
            return {
                u8() { if (pos >= bytes.length) throw new Error('EOF'); return bytes[pos++]; },
                i16() { const v = this.u8() | (this.u8() << 8); return v >= 0x8000 ? v - 0x10000 : v; },
                u16() { return this.u8() | (this.u8() << 8); },
                str() {
                    const len = this.u16();
                    if (pos + len > bytes.length) throw new Error('EOF');
                    const out = dec.decode(bytes.subarray(pos, pos + len));
                    pos += len;
                    return out;
                },
                readParams() {
                    const mask = this.u8();
                    const out = {};
                    if (mask & 1) out.h = this.i16();
                    if (mask & 2) out.s = this.u16();
                    if (mask & 4) out.b = this.u16();
                    if (mask & 8) out.c = this.u16();
                    if (mask & 16) {
                        const r = this.u8().toString(16).padStart(2, '0');
                        const g = this.u8().toString(16).padStart(2, '0');
                        const b = this.u8().toString(16).padStart(2, '0');
                        out.te = 1;
                        out.tc = '#' + r + g + b;
                        out.ts = this.u8();
                    }
                    if (mask & 32) {
                        out.cm = 1;
                        out.cr = this.u8() / 2;
                    }
                    if (mask & 64) {
                        const flags = this.u8();
                        const ovMask = flags & 0x1f;
                        const hasPerPatMetrics = Boolean(flags & 0x20);
                        const patDefs = [
                            { id: 'grid', bit: 1 },
                            { id: 'cross', bit: 2 },
                            { id: 'diag', bit: 4 },
                            { id: 'dots', bit: 8 },
                            { id: 'deg30', bit: 16 }
                        ];
                        const parts = [];
                        const cols = {};
                        const alphas = {};
                        const widths = {};
                        const dashes = {};
                        const readHex = () => '#' + [this.u8(), this.u8(), this.u8()].map(v => v.toString(16).padStart(2, '0')).join('');
                        if (flags & 0x40) {
                            for (const pat of patDefs) {
                                if (ovMask & pat.bit) {
                                    parts.push(pat.id);
                                    cols[pat.id] = readHex();
                                    if (hasPerPatMetrics) {
                                        const rawA = this.u8();
                                        alphas[pat.id] = rawA & 0x7f;
                                        widths[pat.id] = this.u8() / 2;
                                        dashes[pat.id] = (rawA & 0x80) ? this.u8() : 0;
                                    }
                                }
                            }
                            out.oc = Object.values(cols)[0] || '#8c96a8';
                            out.ocs = cols;
                        } else {
                            for (const pat of patDefs) {
                                if (ovMask & pat.bit) parts.push(pat.id);
                            }
                            out.oc = readHex();
                        }
                        out.om = parts.length ? parts.join('+') : 'none';
                        out.oo = Boolean(flags & 0x80);
                        if (hasPerPatMetrics) {
                            out.oas = alphas;
                            out.ows = widths;
                            out.ods = dashes;
                            out.oa = Object.values(alphas)[0] ?? 38;
                            out.ot = Object.values(widths)[0] ?? 1;
                        } else {
                            out.oa = this.u8();
                            out.ot = this.u8() / 2;
                        }
                    }
                    return out;
                }
            };
        }

        async function hostLocalAssetsForSharing(onProgress = null) {
            if (typeof GM_xmlhttpRequest !== 'function') {
                return { ok: false, error: 'Auto-upload requires Tampermonkey/Violentmonkey GM_xmlhttpRequest.' };
            }

            const urlUpgradeMap = new Map();
            const collectLocalUrl = val => {
                if (State.isLocalDataUrl(val) && !urlUpgradeMap.has(val)) {
                    urlUpgradeMap.set(val, null);
                }
            };

            const base = State.basePack;
            if (base?.slug === Config.CUSTOM_SLUG) collectLocalUrl(base.url);
            Object.values(State.customBaselineExtras || {}).forEach(collectLocalUrl);
            Object.values(State.extraAssignments || {}).forEach(collectLocalUrl);
            Object.values(State.recolorMeta || {}).forEach(entry => {
                if (entry) collectLocalUrl(entry.source);
            });

            // Also host & cache baked composite tiles.png / recolored extras so Apply is instant
            let uploadedCount = 0;
            const tilesIsLocal = base?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(base.url);
            const hasCustomOrMixedCells = Object.values(State.cellAssignments).some(v => v !== State.basePackIndex || State.isCellCustom(v));
            const tilesNeedHost = State.isTilesModified() || tilesIsLocal || hasCustomOrMixedCells;
            if (tilesNeedHost) {
                CanvasEngine.rebuildComposite();
                const tilesHash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                if (tilesHash && !Storage.getCachedUrlForHash(tilesHash)) {
                    if (onProgress) onProgress('Hosting tiles.png...');
                    const blob = await CanvasEngine.canvasToBlob(CanvasEngine.compositeCanvas);
                    const res = await ImageLoader.uploadBlobToHost(blob, 'tiles.png');
                    if (!res.ok) return { ok: false, error: res.error };
                    Storage.saveCachedUrlForHash(tilesHash, res.url);
                    uploadedCount++;
                }
            }

            const localRecoloredExtras = State.getModifiedLocalExtras();
            for (let i = 0; i < localRecoloredExtras.length; i++) {
                const item = localRecoloredExtras[i];
                const dataUrl = State.extraAssignments[item.file];
                const img = await ImageLoader.loadExternalCORS(dataUrl);
                if (!img) continue;
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                c.getContext('2d').drawImage(img, 0, 0);
                const hash = await Storage.computeCanvasHash(c);
                if (hash && !Storage.getCachedUrlForHash(hash)) {
                    if (onProgress) onProgress(`Hosting ${item.file}...`);
                    const blob = await CanvasEngine.canvasToBlob(c);
                    const res = await ImageLoader.uploadBlobToHost(blob, item.file);
                    if (!res.ok) return { ok: false, error: res.error };
                    Storage.saveCachedUrlForHash(hash, res.url);
                    uploadedCount++;
                }
            }

            if (urlUpgradeMap.size === 0) return { ok: true, uploadedCount };

            const localUrls = Array.from(urlUpgradeMap.keys());

            for (let i = 0; i < localUrls.length; i++) {
                const dataUrl = localUrls[i];
                if (onProgress) onProgress(`Hosting ${i + 1}/${localUrls.length}...`);

                const img = await ImageLoader.loadExternalCORS(dataUrl);
                if (!img) return { ok: false, error: 'Could not read local image data for sharing.' };

                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                c.getContext('2d').drawImage(img, 0, 0);

                const hash = await Storage.computeCanvasHash(c);
                let hostedUrl = hash ? Storage.getCachedUrlForHash(hash) : null;

                if (!hostedUrl) {
                    const blob = await CanvasEngine.canvasToBlob(c);
                    const isTiles = c.width === Config.COLS * Config.TILE_SIZE && c.height === Config.ROWS * Config.TILE_SIZE;
                    const res = await ImageLoader.uploadBlobToHost(blob, isTiles ? 'tiles.png' : 'custom-extra.png');
                    if (!res.ok) return { ok: false, error: res.error };
                    hostedUrl = res.url;
                    if (hash) Storage.saveCachedUrlForHash(hash, hostedUrl);
                    uploadedCount++;
                }

                await ImageLoader.loadExternalCORS(hostedUrl);
                urlUpgradeMap.set(dataUrl, hostedUrl);
            }

            const replaceIfUpgraded = val => (urlUpgradeMap.has(val) ? urlUpgradeMap.get(val) : val);

            if (base?.slug === Config.CUSTOM_SLUG && urlUpgradeMap.has(base.url)) {
                base.url = urlUpgradeMap.get(base.url);
            }
            for (const file of Object.keys(State.customBaselineExtras || {})) {
                State.customBaselineExtras[file] = replaceIfUpgraded(State.customBaselineExtras[file]);
            }
            for (const file of Object.keys(State.extraAssignments || {})) {
                const curVal = State.extraAssignments[file];
                if (urlUpgradeMap.has(curVal)) {
                    State.extraAssignments[file] = urlUpgradeMap.get(curVal);
                    if (State.recolorMeta && State.recolorMeta['extra:' + file]) {
                        State.clearExtraRecolor(file);
                    }
                }
            }
            for (const entry of Object.values(State.recolorMeta || {})) {
                if (entry && urlUpgradeMap.has(entry.source)) {
                    entry.source = urlUpgradeMap.get(entry.source);
                }
            }

            const finalTilesHash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
            const finalTilesUrl = finalTilesHash ? Storage.getCachedUrlForHash(finalTilesHash) : null;
            if (finalTilesUrl) {
                await Storage.upgradeMatchingPresetWithUrl(finalTilesUrl);
            }

            Storage.saveState();
            return { ok: true, uploadedCount };
        }

        const isImgurUrl = val => typeof val === 'string' && /^https?:\/\/(?:i\.)?imgur\.com\//i.test(val);

        function findImgurUrls(extraUrl = null) {
            const urls = new Set();
            const collect = val => { if (isImgurUrl(val)) urls.add(val); };
            collect(extraUrl);
            const base = State.basePack;
            if (base?.slug === Config.CUSTOM_SLUG) collect(base.url);
            Object.values(State.customBaselineExtras || {}).forEach(collect);
            Object.values(State.extraAssignments || {}).forEach(collect);
            Object.values(State.recolorMeta || {}).forEach(entry => {
                if (entry) collect(entry.source);
            });
            return Array.from(urls);
        }

        async function mirrorImgurAssetsToCatbox(onProgress = null) {
            if (typeof GM_xmlhttpRequest !== 'function') {
                return { ok: false, error: 'Auto-upload requires Tampermonkey/Violentmonkey GM_xmlhttpRequest.' };
            }

            const extraCachedImgur = arguments[1] || null;
            const imgurUrls = findImgurUrls(extraCachedImgur);
            if (imgurUrls.length === 0) return { ok: true, mirroredCount: 0 };

            const urlUpgradeMap = new Map();
            let mirroredCount = 0;

            for (let i = 0; i < imgurUrls.length; i++) {
                const oldUrl = imgurUrls[i];
                if (onProgress) onProgress(`Mirroring ${i + 1}/${imgurUrls.length}...`);

                const img = await ImageLoader.loadExternalCORS(oldUrl);
                if (!img) return { ok: false, error: 'Could not load one of the Imgur links (it may have expired).' };

                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                c.getContext('2d').drawImage(img, 0, 0);

                const hash = await Storage.computeCanvasHash(c);
                let hostedUrl = hash ? Storage.getCachedUrlForHash(hash) : null;

                if (!hostedUrl || isImgurUrl(hostedUrl)) {
                    const blob = await CanvasEngine.canvasToBlob(c);
                    if (!blob) return { ok: false, error: 'Imgur blocked pixel access (CORS) on that image.' };
                    const isTiles = c.width === Config.COLS * Config.TILE_SIZE && c.height === Config.ROWS * Config.TILE_SIZE;
                    const res = await ImageLoader.uploadBlobToHost(blob, isTiles ? 'tiles.png' : 'custom-extra.png');
                    if (!res.ok) return { ok: false, error: res.error };
                    hostedUrl = res.url;
                    if (hash) Storage.saveCachedUrlForHash(hash, hostedUrl);
                    mirroredCount++;
                }

                await ImageLoader.loadExternalCORS(hostedUrl);
                urlUpgradeMap.set(oldUrl, hostedUrl);
                Storage.removeCachedUrl(oldUrl);
            }

            const replaceIfUpgraded = val => (urlUpgradeMap.has(val) ? urlUpgradeMap.get(val) : val);

            const base = State.basePack;
            if (base?.slug === Config.CUSTOM_SLUG && urlUpgradeMap.has(base.url)) {
                base.url = urlUpgradeMap.get(base.url);
            }
            for (const file of Object.keys(State.customBaselineExtras || {})) {
                State.customBaselineExtras[file] = replaceIfUpgraded(State.customBaselineExtras[file]);
            }
            for (const file of Object.keys(State.extraAssignments || {})) {
                if (!State.recolorMeta[`extra:${file}`]) {
                    State.extraAssignments[file] = replaceIfUpgraded(State.extraAssignments[file]);
                }
            }
            for (const entry of Object.values(State.recolorMeta || {})) {
                if (entry && urlUpgradeMap.has(entry.source)) {
                    entry.source = urlUpgradeMap.get(entry.source);
                }
            }

            if (State.presetBaseline) {
                for (const [k, v] of Object.entries(State.presetBaseline.extras || {})) {
                    State.presetBaseline.extras[k] = replaceIfUpgraded(v);
                }
                for (const entry of Object.values(State.presetBaseline.recolorMeta || {})) {
                    if (entry && urlUpgradeMap.has(entry.source)) {
                        entry.source = urlUpgradeMap.get(entry.source);
                    }
                }
            }

            // Ensure baked composite tiles.png & any recolored local extras are also hosted on Catbox
            const baseNow = State.basePack;
            const tilesIsLocal = baseNow?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(baseNow.url);
            const hasMixedCells = Object.values(State.cellAssignments).some(v => v !== State.basePackIndex || State.isCellCustom(v));
            if (State.isTilesModified() || tilesIsLocal || hasMixedCells) {
                CanvasEngine.rebuildComposite();
                const compHash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                const cachedComp = compHash ? Storage.getCachedUrlForHash(compHash) : null;
                if (compHash && (!cachedComp || isImgurUrl(cachedComp))) {
                    if (onProgress) onProgress('Hosting tiles.png...');
                    const blob = await CanvasEngine.canvasToBlob(CanvasEngine.compositeCanvas);
                    if (blob) {
                        const up = await ImageLoader.uploadBlobToHost(blob, 'tiles.png');
                        if (up.ok) {
                            if (cachedComp) Storage.removeCachedUrl(cachedComp);
                            Storage.saveCachedUrlForHash(compHash, up.url);
                            await Storage.upgradeMatchingPresetWithUrl(up.url, cachedComp);
                            mirroredCount++;
                        }
                    }
                }
            }

            const localRecoloredExtras = State.getModifiedLocalExtras();
            for (const item of localRecoloredExtras) {
                const dataUrl = State.extraAssignments[item.file];
                const img = await ImageLoader.loadExternalCORS(dataUrl);
                if (!img) continue;
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                c.getContext('2d').drawImage(img, 0, 0);
                const exHash = await Storage.computeCanvasHash(c);
                const cachedEx = exHash ? Storage.getCachedUrlForHash(exHash) : null;
                if (exHash && (!cachedEx || isImgurUrl(cachedEx))) {
                    if (onProgress) onProgress('Hosting ' + item.file + '...');
                    const blob = await CanvasEngine.canvasToBlob(c);
                    if (blob) {
                        const up = await ImageLoader.uploadBlobToHost(blob, item.file);
                        if (up.ok) {
                            if (cachedEx) Storage.removeCachedUrl(cachedEx);
                            Storage.saveCachedUrlForHash(exHash, up.url);
                            mirroredCount++;
                        }
                    }
                }
            }

            Storage.saveState();
            for (const [oldUrl, hostedUrl] of urlUpgradeMap.entries()) {
                await Storage.upgradeMatchingPresetWithUrl(hostedUrl, oldUrl);
            }
            return { ok: true, mirroredCount };
        }

        const GROUP_FLAT_SETS = Config.EXACT_GROUPS.map(g => g.cells.map(([x, y]) => y * Config.COLS + x));

        function encodeCellTargets(flatCells, w) {
            const set = new Set(flatCells);
            const entries = new Array();
            for (let gIdx = 0; gIdx < GROUP_FLAT_SETS.length; gIdx++) {
                const gCells = GROUP_FLAT_SETS[gIdx];
                if (gCells.length > 1 && gCells.every(f => set.has(f))) {
                    entries.push({ mode: 0, val: gIdx });
                    gCells.forEach(f => set.delete(f));
                }
            }
            if (set.size > 0 && set.size <= 14) {
                for (const f of set) entries.push({ mode: 1, val: f });
                set.clear();
            }
            if (set.size > 0) {
                const mask = new Uint8Array(22);
                for (const f of set) mask[f >> 3] |= (1 << (f & 7));
                entries.push({ mode: 2, mask });
            }
            w.u8(entries.length);
            for (const ent of entries) {
                w.u8(ent.mode);
                if (ent.mode === 0 || ent.mode === 1) {
                    w.u8(ent.val);
                } else {
                    for (let i = 0; i < 22; i++) w.u8(ent.mask[i]);
                }
            }
        }

        function decodeCellTargets(r) {
            const count = r.u8();
            const out = new Array();
            for (let i = 0; i < count; i++) {
                const mode = r.u8();
                if (mode === 0) {
                    const gCells = GROUP_FLAT_SETS[r.u8()];
                    if (gCells) out.push(...gCells);
                } else if (mode === 1) {
                    const f = r.u8();
                    if (f < 176) out.push(f);
                } else {
                    for (let bIdx = 0; bIdx < 22; bIdx++) {
                        const byte = r.u8();
                        if (!byte) continue;
                        for (let bit = 0; bit < 8; bit++) {
                            const flat = (bIdx << 3) + bit;
                            if (flat < 176 && (byte & (1 << bit))) out.push(flat);
                        }
                    }
                }
            }
            return out;
        }

        async function encode(presetName = null) {
            const base = State.basePack;
            const unhostedFiles = new Array();
            const strTable = new Array();
            const strMap = new Map();
            const intern = s => {
                const key = s === null ? '\0' : String(s);
                if (strMap.has(key)) return strMap.get(key);
                const idx = strTable.length;
                strTable.push(s);
                strMap.set(key, idx);
                return idx;
            };

            const baseSlugIdx = intern(base.slug);
            let customUrlIdx = 0xff;
            const baseExtras = new Array();
            if (base.slug === Config.CUSTOM_SLUG && base.url) {
                if (State.isLocalDataUrl(base.url)) {
                    unhostedFiles.push('tiles.png');
                } else {
                    customUrlIdx = intern(shortenUrl(base.url));
                }
                for (const [file, val] of Object.entries(State.customBaselineExtras)) {
                    const serialized = serializeSourceRef(val);
                    if (serialized === '__local_unhosted__') unhostedFiles.push(file);
                    else {
                        const fIdx = Config.ALL_EXTRA_ITEMS.findIndex(it => it.file === file);
                        if (fIdx >= 0) baseExtras.push(Array.of(fIdx, intern(serialized)));
                    }
                }
            } else if (typeof CanvasEngine !== 'undefined' && CanvasEngine.compositeCanvas) {
                const tilesIsLocal = base.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(base.url);
                const hasMixed = Object.values(State.cellAssignments).some(v => v !== State.basePackIndex || State.isCellCustom(v));
                if (State.isTilesModified() || tilesIsLocal || hasMixed) {
                    const tilesHash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                    const hostedTiles = tilesHash ? Storage.getCachedUrlForHash(tilesHash) : null;
                    if (hostedTiles && !State.isLocalDataUrl(hostedTiles)) {
                        customUrlIdx = intern(shortenUrl(hostedTiles));
                    }
                }
            }

            const swappedBySlug = new Map();
            const recolorBuckets = new Map();

            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const key = `${x},${y}`;
                    const idx = State.cellAssignments[key];
                    const flat = y * Config.COLS + x;
                    if (idx !== State.basePackIndex && State.packs[idx]) {
                        const sIdx = intern(State.packs[idx].slug);
                        let arr = swappedBySlug.get(sIdx);
                        if (!arr) { arr = new Array(); swappedBySlug.set(sIdx, arr); }
                        arr.push(flat);
                    } else if (State.isCellCustom(idx)) {
                        const meta = State.recolorMeta[`cell:${key}`];
                        const srcRef = meta ? serializeSourceRef(meta.source) : '__local_unhosted__';
                        if (!meta || srcRef === '__local_unhosted__') {
                            unhostedFiles.push('tiles.png');
                        } else {
                            const p = meta.params || {};
                            const bucketKey = `${srcRef}|${JSON.stringify(p)}`;
                            let bucket = recolorBuckets.get(bucketKey);
                            if (!bucket) {
                                bucket = { srcIdx: intern(srcRef), p, cells: new Array() };
                                recolorBuckets.set(bucketKey, bucket);
                            }
                            bucket.cells.push(flat);
                        }
                    }
                }
            }

            const extraDiffs = new Array();
            const recolorExtras = new Array();
            Config.ALL_EXTRA_ITEMS.forEach((item, fIdx) => {
                if (!State.isExtraModified(item.file)) return;
                const val = State.extraAssignments[item.file];
                const meta = State.recolorMeta[`extra:${item.file}`];
                if (State.isLocalDataUrl(val) && meta) {
                    const srcRef = serializeSourceRef(meta.source);
                    if (srcRef === '__local_unhosted__') {
                        unhostedFiles.push(item.file);
                    } else {
                        const ap = meta.activeParams || meta.params || {};
                        const cp = meta.cooldownParams || ap;
                        const isSplit = JSON.stringify(ap) !== JSON.stringify(cp);
                        recolorExtras.push({ fIdx, srcIdx: intern(srcRef), ap, cp, isSplit });
                    }
                } else {
                    const serialized = serializeSourceRef(val);
                    if (serialized === '__local_unhosted__') unhostedFiles.push(item.file);
                    else if (!base.slug || base.slug === Config.CUSTOM_SLUG || serialized !== base.slug) {
                        extraDiffs.push(Array.of(fIdx, intern(serialized)));
                    }
                }
            });

            const uniqueUh = Array.from(new Set(unhostedFiles));
            const w = createBinWriter();
            w.u8(5);
            w.packedName(presetName);
            w.u8(strTable.length);
            const urlKindMap = { 'cb:': 2, 'im:': 4, 'fi:': 6 };
            const extraUrlKindMap = { 'cb:': 3, 'im:': 5, 'fi:': 7 };
            const pfxLen = Config.CUSTOM_EXTRA_PREFIX.length;
            for (const s of strTable) {
                if (s === null) {
                    w.u8(0);
                } else if (typeof s === 'string' && urlKindMap[s.slice(0, 3)]) {
                    w.u8(urlKindMap[s.slice(0, 3)]);
                    w.str(s.slice(3));
                } else if (typeof s === 'string' && s.startsWith(Config.CUSTOM_EXTRA_PREFIX) && extraUrlKindMap[s.slice(pfxLen, pfxLen + 3)]) {
                    w.u8(extraUrlKindMap[s.slice(pfxLen, pfxLen + 3)]);
                    w.str(s.slice(pfxLen + 3));
                } else {
                    w.u8(1);
                    w.str(s);
                }
            }
            w.u8(baseSlugIdx);
            w.u8(customUrlIdx);
            w.u8(baseExtras.length);
            for (const [fIdx, sIdx] of baseExtras) { w.u8(fIdx); w.u8(sIdx); }

            w.u8(swappedBySlug.size);
            for (const [sIdx, flatCells] of swappedBySlug.entries()) {
                w.u8(sIdx);
                encodeCellTargets(flatCells, w);
            }

            w.u8(recolorBuckets.size);
            for (const b of recolorBuckets.values()) {
                w.u8(b.srcIdx);
                w.writeParams(b.p);
                encodeCellTargets(b.cells, w);
            }

            w.u8(extraDiffs.length);
            for (const [fIdx, sIdx] of extraDiffs) { w.u8(fIdx); w.u8(sIdx); }

            w.u8(recolorExtras.length);
            for (const re of recolorExtras) {
                w.u8(re.fIdx | (re.isSplit ? 0x80 : 0));
                w.u8(re.srcIdx);
                w.writeParams(re.ap);
                if (re.isSplit) w.writeParams(re.cp);
            }

            w.u8(uniqueUh.length);
            for (const f of uniqueUh) w.str(f);

            const rawBytes = w.toBytes();
            const compressed = await deflateBytes(rawBytes);
            return `TPB3:${bytesToBase64Url(compressed || rawBytes)}`;
        }

        async function decode(rawCode) {
            const cleaned = (rawCode || '').trim();
            const isV3 = cleaned.startsWith('TPB3:');
            if (!isV3 && !cleaned.startsWith('TPB2:')) {
                return { ok: false, error: 'Invalid share code (must start with TPB3: or TPB2:).' };
            }

            try {
                if (typeof DecompressionStream === 'undefined') {
                    return { ok: false, error: 'Your browser cannot decompress share codes.' };
                }
                const compressed = base64UrlToBytes(cleaned.slice(5));
                const bytes = await inflateBytes(compressed);
                if (!bytes) return { ok: false, error: 'Invalid or corrupted share code (could not decompress).' };

                if (!isV3) {
                    const data = JSON.parse(new TextDecoder().decode(bytes));
                    if (!data || typeof data.b !== 'string') {
                        return { ok: false, error: 'Share code is missing base pack data.' };
                    }
                    return { ok: true, data };
                }

                const r = createBinReader(bytes);
                const binVer = r.u8();
                if (binVer !== 3 && binVer !== 4 && binVer !== 5) {
                    return { ok: false, error: 'Unsupported TPB3 binary version.' };
                }

                if (binVer === 4 || binVer === 5) {
                    const embeddedName = binVer === 5 ? decodeNameFromReader(r) : r.str();
                    const strCount = r.u8();
                    const strTable = new Array();
                    const kindToTag = { 2: 'cb:', 4: 'im:', 6: 'fi:' };
                    const kindToExtraTag = { 3: 'cb:', 5: 'im:', 7: 'fi:' };
                    for (let i = 0; i < strCount; i++) {
                        const kind = r.u8();
                        if (kind === 0) strTable.push(null);
                        else if (kindToTag[kind]) strTable.push(kindToTag[kind] + r.str());
                        else if (kindToExtraTag[kind]) strTable.push(Config.CUSTOM_EXTRA_PREFIX + kindToExtraTag[kind] + r.str());
                        else strTable.push(r.str());
                    }

                    const data = { b: strTable[r.u8()] };
                    if (!data.b) return { ok: false, error: 'Share code is missing base pack data.' };
                    if (embeddedName) data.n = embeddedName;

                    const customUrlIdx = r.u8();
                    if (customUrlIdx !== 0xff && strTable[customUrlIdx]) {
                        data.u = expandUrl(strTable[customUrlIdx]);
                    }

                    const beCount = r.u8();
                    if (beCount > 0) {
                        data.be = {};
                        for (let i = 0; i < beCount; i++) {
                            const item = Config.ALL_EXTRA_ITEMS[r.u8()];
                            const tok = expandSourceToken(strTable[r.u8()]);
                            if (item) data.be[item.file] = tok;
                        }
                    }

                    const swapGroupCount = r.u8();
                    if (swapGroupCount > 0) {
                        data.c = {};
                        for (let i = 0; i < swapGroupCount; i++) {
                            const slug = strTable[r.u8()];
                            const cells = decodeCellTargets(r);
                            if (slug && cells.length > 0) data.c[slug] = cells;
                        }
                    }

                    const rcCount = r.u8();
                    if (rcCount > 0) {
                        data.rc = new Array();
                        for (let i = 0; i < rcCount; i++) {
                            const src = expandSourceToken(strTable[r.u8()]);
                            const p = r.readParams();
                            const cells = decodeCellTargets(r);
                            data.rc.push({ src, p, cells });
                        }
                    }

                    const eCount = r.u8();
                    if (eCount > 0) {
                        data.e = {};
                        for (let i = 0; i < eCount; i++) {
                            const item = Config.ALL_EXTRA_ITEMS[r.u8()];
                            const tok = expandSourceToken(strTable[r.u8()]);
                            if (item) data.e[item.file] = tok;
                        }
                    }

                    const reCount = r.u8();
                    if (reCount > 0) {
                        data.re = {};
                        for (let i = 0; i < reCount; i++) {
                            const rawFlags = r.u8();
                            const isSplit = Boolean(rawFlags & 0x80);
                            const item = Config.ALL_EXTRA_ITEMS[rawFlags & 0x7f];
                            const src = expandSourceToken(strTable[r.u8()]);
                            const ap = r.readParams();
                            const cp = isSplit ? r.readParams() : { ...ap };
                            if (item) data.re[item.file] = { src, ap, cp };
                        }
                    }

                    const uhCount = r.u8();
                    if (uhCount > 0) {
                        data.uh = new Array();
                        for (let i = 0; i < uhCount; i++) data.uh.push(r.str());
                    }

                    return { ok: true, data };
                }

                const embeddedName = r.str();
                const strCount = r.u16();
                const strTable = [];
                for (let i = 0; i < strCount; i++) {
                    const kind = r.u8();
                    strTable.push(kind === 0 ? null : r.str());
                }

                const data = { b: strTable[r.u16()] };
                if (!data.b) return { ok: false, error: 'Share code is missing base pack data.' };
                if (embeddedName) data.n = embeddedName;

                const customUrlIdx = r.u16();
                if (customUrlIdx !== 0xffff && strTable[customUrlIdx]) {
                    data.u = expandUrl(strTable[customUrlIdx]);
                }

                const beCount = r.u8();
                if (beCount > 0) {
                    data.be = {};
                    for (let i = 0; i < beCount; i++) {
                        const item = Config.ALL_EXTRA_ITEMS[r.u8()];
                        const tok = expandSourceToken(strTable[r.u16()]);
                        if (item) data.be[item.file] = tok;
                    }
                }

                const maskBytes = new Uint8Array(22);
                for (let i = 0; i < 22; i++) maskBytes[i] = r.u8();
                const cellGroups = {};
                for (let flat = 0; flat < 176; flat++) {
                    if (maskBytes[flat >> 3] & (1 << (flat & 7))) {
                        const slug = strTable[r.u16()];
                        if (slug) (cellGroups[slug] ||= []).push(flat);
                    }
                }
                if (Object.keys(cellGroups).length > 0) data.c = cellGroups;

                const rcCount = r.u16();
                if (rcCount > 0) {
                    data.rc = [];
                    for (let i = 0; i < rcCount; i++) {
                        const src = expandSourceToken(strTable[r.u16()]);
                        const p = r.readParams();
                        const cells = [];
                        for (let bIdx = 0; bIdx < 22; bIdx++) {
                            const byte = r.u8();
                            if (!byte) continue;
                            for (let bit = 0; bit < 8; bit++) {
                                const flat = (bIdx << 3) + bit;
                                if (flat < 176 && (byte & (1 << bit))) cells.push(flat);
                            }
                        }
                        data.rc.push({ src, p, cells });
                    }
                }

                const eCount = r.u8();
                if (eCount > 0) {
                    data.e = {};
                    for (let i = 0; i < eCount; i++) {
                        const item = Config.ALL_EXTRA_ITEMS[r.u8()];
                        const tok = expandSourceToken(strTable[r.u16()]);
                        if (item) data.e[item.file] = tok;
                    }
                }

                const reCount = r.u8();
                if (reCount > 0) {
                    data.re = {};
                    for (let i = 0; i < reCount; i++) {
                        const item = Config.ALL_EXTRA_ITEMS[r.u8()];
                        const src = expandSourceToken(strTable[r.u16()]);
                        const ap = r.readParams();
                        const cp = r.readParams();
                        if (item) data.re[item.file] = { src, ap, cp };
                    }
                }
                const uhCount = r.u8();
                if (uhCount > 0) {
                    data.uh = [];
                    for (let i = 0; i < uhCount; i++) data.uh.push(r.str());
                }
                return { ok: true, data };
            } catch (_) {
                return { ok: false, error: 'Could not decode share code (corrupted or truncated).' };
            }
        }

        async function withEmbeddedName(rawCode, nextName = null, fallbackCustomUrl = null) {
            const cleaned = (rawCode || '').trim();
            if (!cleaned.startsWith('TPB3:')) return cleaned;
            const decoded = await decode(cleaned);
            if (!decoded.ok) return cleaned;

            if (fallbackCustomUrl && !State.isLocalDataUrl(fallbackCustomUrl) && !decoded.data?.u) {
                const compressed0 = base64UrlToBytes(cleaned.slice(5));
                const bytes0 = await inflateBytes(compressed0);
                if (bytes0 && (bytes0[0] === 4 || bytes0[0] === 5)) {
                    let pos0 = 1;
                    if (bytes0[0] === 5) {
                        const h0 = bytes0[1];
                        pos0 = 2 + ((h0 & 0x80) ? Math.ceil(((h0 & 0x7f) * 6) / 8) : (h0 & 0x7f));
                    } else {
                        pos0 = 3 + (bytes0[1] | (bytes0[2] << 8));
                    }
                    const oldStrCount = bytes0[pos0];
                    if (oldStrCount < 254) {
                        const shortTok = shortenUrl(fallbackCustomUrl);
                        const tokKindMap = { 'cb:': 2, 'im:': 4, 'fi:': 6 };
                        const tokKind = tokKindMap[shortTok.slice(0, 3)] || 1;
                        const payloadStr = tokKind > 1 ? shortTok.slice(3) : shortTok;
                        const strBytes = new TextEncoder().encode(payloadStr);
                        let scan = pos0 + 1;
                        for (let i = 0; i < oldStrCount; i++) {
                            const k = bytes0[scan++];
                            if (k !== 0) {
                                const sl = bytes0[scan] | (bytes0[scan + 1] << 8);
                                scan += 2 + sl;
                            }
                        }
                        const newEntry = new Uint8Array(3 + strBytes.length);
                        newEntry[0] = tokKind;
                        newEntry[1] = strBytes.length & 0xff;
                        newEntry[2] = (strBytes.length >> 8) & 0xff;
                        newEntry.set(strBytes, 3);

                        const rebuilt = new Uint8Array(bytes0.length + newEntry.length);
                        rebuilt.set(bytes0.subarray(0, scan), 0);
                        rebuilt[pos0] = oldStrCount + 1;
                        rebuilt.set(newEntry, scan);
                        rebuilt.set(bytes0.subarray(scan), scan + newEntry.length);
                        rebuilt[scan + newEntry.length + 1] = oldStrCount;

                        const recomp0 = await deflateBytes(rebuilt);
                        const upgradedCode = 'TPB3:' + bytesToBase64Url(recomp0 || rebuilt);
                        return withEmbeddedName(upgradedCode, nextName, null);
                    }
                }
            }

            const compressed = base64UrlToBytes(cleaned.slice(5));
            const bytes = await inflateBytes(compressed);
            if (!bytes || bytes.length < 4) return cleaned;

            const binVer = bytes[0];
            if (binVer !== 3 && binVer !== 4 && binVer !== 5) return cleaned;

            let restOffset = 0;
            if (binVer === 3) {
                restOffset = 1;
            } else if (binVer === 5) {
                const hdr = bytes[1];
                const is6Bit = Boolean(hdr & 0x80);
                const len = hdr & 0x7f;
                restOffset = 2 + (is6Bit ? Math.ceil((len * 6) / 8) : len);
            } else {
                const oldNameLen = bytes[1] | (bytes[2] << 8);
                restOffset = 3 + oldNameLen;
            }
            if (restOffset > bytes.length) return cleaned;

            const tail = bytes.subarray(restOffset);
            const nextVer = binVer === 3 ? 3 : 5;
            const nameBytes = nextVer === 5
            ? encodeNameBytes(nextName)
            : (() => {
                const nb = new TextEncoder().encode((nextName || '').trim());
                const arr = new Uint8Array(2 + nb.length);
                arr[0] = nb.length & 0xff;
                arr[1] = (nb.length >> 8) & 0xff;
                arr.set(nb, 2);
                return arr;
            })();
            const out = new Uint8Array(1 + nameBytes.length + tail.length);
            out[0] = nextVer;
            out.set(nameBytes, 1);
            out.set(tail, 1 + nameBytes.length);

            const recompressed = await deflateBytes(out);
            return `TPB3:${bytesToBase64Url(recompressed || out)}`;
        }

        return { encode, decode, withEmbeddedName, hostLocalAssetsForSharing, isImgurUrl, findImgurUrls, mirrorImgurAssetsToCatbox };
    })();

    // =========================================================================
    // 6. PERSISTENCE (LOCALSTORAGE)
    // =========================================================================
    const Storage = (() => {
        function serializeAssignment(val) {
            if (val === null || val === undefined) return '__default__';
            if (State.isCustomUrlAssignment(val)) return `${Config.CUSTOM_EXTRA_PREFIX}${val}`;
            return State.packs[val]?.slug ?? '__default__';
        }

        function deserializeAssignment(token, slugToIdx) {
            if (typeof token === 'number' && State.packs[token]) return token;
            if (!token || token === '__default__') return null;
            if (typeof token === 'string' && token.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                return token.slice(Config.CUSTOM_EXTRA_PREFIX.length);
            }
            return slugToIdx.has(token) ? slugToIdx.get(token) : null;
        }

        function serializeRecolorData() {
            const cellBuckets = new Map();
            const extraRecipes = {};

            for (const [key, entry] of Object.entries(State.recolorMeta || {})) {
                if (!entry || typeof entry !== 'object') continue;
                const srcToken = serializeAssignment(entry.source);
                if (key.startsWith('cell:')) {
                    const [x, y] = key.slice(5).split(',').map(Number);
                    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
                    const p = entry.params || {};
                    const bKey = `${srcToken}|${JSON.stringify(p)}`;
                    let bucket = cellBuckets.get(bKey);
                    if (!bucket) {
                        bucket = { src: srcToken, p, cells: [] };
                        cellBuckets.set(bKey, bucket);
                    }
                    bucket.cells.push(y * Config.COLS + x);
                } else if (key.startsWith('extra:')) {
                    const file = key.slice(6);
                    extraRecipes[file] = { ...entry, source: srcToken };
                }
            }

            return {
                buckets: Array.from(cellBuckets.values()),
                extras: extraRecipes
            };
        }

        function deserializeRecolorData(saved, slugToIdx) {
            const metaOut = {};
            const cellItemsToBake = [];
            const extraItemsToBake = [];

            // New compact bucketed format (v1.4.1+)
            if (Array.isArray(saved.recolorBuckets)) {
                for (const bucket of saved.recolorBuckets) {
                    if (!bucket || !Array.isArray(bucket.cells)) continue;
                    const source = deserializeAssignment(bucket.src, slugToIdx);
                    const params = bucket.p || {};
                    for (const flat of bucket.cells) {
                        const x = flat % Config.COLS;
                        const y = Math.floor(flat / Config.COLS);
                        if (x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS) {
                            metaOut[`cell:${x},${y}`] = { source, params: { ...params } };
                            cellItemsToBake.push({ x, y, source, params });
                        }
                    }
                }
            }

            if (saved.recolorExtras && typeof saved.recolorExtras === 'object') {
                for (const [file, entry] of Object.entries(saved.recolorExtras)) {
                    if (!entry || typeof entry !== 'object') continue;
                    const source = deserializeAssignment(entry.source, slugToIdx);
                    metaOut[`extra:${file}`] = { ...entry, source };
                    const actP = entry.activeParams || entry.params || {};
                    const cdP = entry.cooldownParams || actP;
                    extraItemsToBake.push({ file, source, activeParams: actP, cooldownParams: cdP });
                }
            }

            // Backward compatibility with flat recolorMeta format
            if (saved.recolorMeta && typeof saved.recolorMeta === 'object') {
                for (const [key, entry] of Object.entries(saved.recolorMeta)) {
                    if (!entry || typeof entry !== 'object') continue;
                    const source = deserializeAssignment(entry.source, slugToIdx);
                    metaOut[key] = { ...entry, source };
                    if (key.startsWith('cell:')) {
                        const [x, y] = key.slice(5).split(',').map(Number);
                        if (Number.isFinite(x) && Number.isFinite(y)) {
                            cellItemsToBake.push({ x, y, source, params: entry.params || {} });
                        }
                    } else if (key.startsWith('extra:')) {
                        const file = key.slice(6);
                        const actP = entry.activeParams || entry.params || {};
                        const cdP = entry.cooldownParams || actP;
                        extraItemsToBake.push({ file, source, activeParams: actP, cooldownParams: cdP });
                    }
                }
            }

            return { metaOut, cellItemsToBake, extraItemsToBake };
        }

        let onQuotaExceeded = null;
        let quotaWarnedThisSession = false;
        function setOnQuotaExceeded(cb) {
            onQuotaExceeded = cb;
        }

        function saveState() {
            const buildPayload = includeDrafts => {
                const { buckets, extras: recolorExtras } = serializeRecolorData();
                const payload = {
                    baseSlug: State.basePack?.slug,
                    cells: {},
                    customSheets: {},
                    extras: {},
                    recolorBuckets: buckets,
                    recolorExtras,
                    recolorDrafts: includeDrafts ? (State.recolorDrafts || {}) : {},
                    presetBaseline: State.presetBaseline ? {
                        name: State.presetBaseline.name,
                        cells: Object.fromEntries(
                            Object.entries(State.presetBaseline.cells || {}).map(([k, v]) => [k, State.isCellCustom(v) ? '@recolor' : v])
                        ),
                        extras: Object.fromEntries(
                            Object.entries(State.presetBaseline.extras || {}).map(([k, v]) => [k, State.isLocalDataUrl(v) ? '@recolor' : v])
                        ),
                        recolorMeta: JSON.parse(JSON.stringify(State.presetBaseline.recolorMeta || {}))
                    } : null
                };
                const sheetToId = new Map();
                for (const [key, val] of Object.entries(State.cellAssignments)) {
                    if (State.isCellCustom(val)) {
                        const meta = State.recolorMeta[`cell:${key}`];
                        if (!meta || State.isLocalDataUrl(meta.source)) {
                            let id = sheetToId.get(val);
                            if (!id) {
                                id = `c${sheetToId.size}`;
                                sheetToId.set(val, id);
                                payload.customSheets[id] = val;
                            }
                            payload.cells[key] = `@custom:${id}`;
                        }
                    } else if (State.packs[val] && val !== State.basePackIndex) {
                        payload.cells[key] = State.packs[val].slug;
                    }
                }
                for (const [file, val] of Object.entries(State.extraAssignments)) {
                    const meta = State.recolorMeta[`extra:${file}`];
                    if (State.isLocalDataUrl(val) && meta && !State.isLocalDataUrl(meta.source)) {
                        continue;
                    }
                    payload.extras[file] = serializeAssignment(val);
                }
                const customPack = State.packs.find(p => p.slug === Config.CUSTOM_SLUG);
                if (customPack && (includeDrafts || !State.isLocalDataUrl(customPack.url))) {
                    payload.customPackUrl = customPack.url;
                    payload.customBaselineExtras = {};
                    for (const [file, val] of Object.entries(State.customBaselineExtras)) {
                        payload.customBaselineExtras[file] = serializeAssignment(val);
                    }
                }
                return JSON.stringify(payload);
            };

            const serializedWithDrafts = buildPayload(true);
            try {
                localStorage.setItem(Config.STORAGE_KEY, serializedWithDrafts);
            } catch (err1) {
                if (err1?.name !== 'QuotaExceededError') {
                    console.error('[Texture Workshop] saveState error:', err1);
                    return;
                }
                try {
                    State.recolorDrafts = {};
                    localStorage.setItem(Config.STORAGE_KEY, buildPayload(false));
                } catch (err2) {
                    if (!quotaWarnedThisSession && onQuotaExceeded) {
                        quotaWarnedThisSession = true;
                        onQuotaExceeded(err2);
                    }
                }
            }
        }

        async function assignBaseExtras(packIdx) {
            const pack = State.packs[packIdx];
            await Promise.all(Config.ALL_EXTRA_ITEMS.map(async it => {
                const img = await ImageLoader.loadExtraImage(pack, it.file);
                State.extraAssignments[it.file] = img ? packIdx : null;
            }));
        }

        async function loadSavedStateOrDefault() {
            const classicIdx = State.packs.findIndex(p => p.slug === 'classic');
            State.basePackIndex = classicIdx >= 0 ? classicIdx : 0;

            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    State.cellAssignments[`${x},${y}`] = State.basePackIndex;
                }
            }

            try {
                const raw = localStorage.getItem(Config.STORAGE_KEY);
                if (!raw) {
                    await assignBaseExtras(State.basePackIndex);
                    return;
                }
                const saved = JSON.parse(raw);
                if (!saved.extras) {
                    await assignBaseExtras(State.basePackIndex);
                }
                State.recolorDrafts = (saved.recolorDrafts && typeof saved.recolorDrafts === 'object') ? saved.recolorDrafts : {};
                State.presetBaseline = (saved.presetBaseline && typeof saved.presetBaseline === 'object' && saved.presetBaseline.name)
                    ? saved.presetBaseline
                : null;
                if (State.presetBaseline) {
                    const pbCells = State.presetBaseline.cells || {};
                    const pbExtras = State.presetBaseline.extras || {};
                    const pbMeta = State.presetBaseline.recolorMeta || {};
                    for (const [k, v] of Object.entries(pbCells)) {
                        if (v === '@recolor' && !pbMeta[`cell:${k}`]) pbCells[k] = State.basePackIndex;
                    }
                    for (const [k, v] of Object.entries(pbExtras)) {
                        if (v === '@recolor' && !pbMeta[`extra:${k}`]) pbExtras[k] = null;
                    }
                }

                if (saved.customPackUrl) {
                    const customImg = await ImageLoader.loadExternalCORS(saved.customPackUrl);
                    if (customImg) {
                        State.packs.unshift({
                            name: 'Custom Tiles',
                            slug: Config.CUSTOM_SLUG,
                            url: saved.customPackUrl,
                            img: customImg,
                            extras: {}
                        });
                        for (const k of Object.keys(State.cellAssignments)) {
                            if (typeof State.cellAssignments[k] === 'number') State.cellAssignments[k] += 1;
                        }
                        for (const k of Object.keys(State.extraAssignments)) {
                            if (typeof State.extraAssignments[k] === 'number') State.extraAssignments[k] += 1;
                        }
                    }
                }

                const slugToIdx = new Map(State.packs.map((p, i) => [p.slug, i]));
                const { metaOut, cellItemsToBake, extraItemsToBake } = deserializeRecolorData(saved, slugToIdx);
                State.recolorMeta = metaOut;

                if (saved.baseSlug && slugToIdx.has(saved.baseSlug)) {
                    State.basePackIndex = slugToIdx.get(saved.baseSlug);
                    for (let y = 0; y < Config.ROWS; y++) {
                        for (let x = 0; x < Config.COLS; x++) {
                            State.cellAssignments[`${x},${y}`] = State.basePackIndex;
                        }
                    }
                }
                const usedIndices = new Set([State.basePackIndex]);
                const customUrlPromises = [];
                const customSheets = (saved.customSheets && typeof saved.customSheets === 'object') ? saved.customSheets : {};

                if (saved.cells) {
                    for (const [key, token] of Object.entries(saved.cells)) {
                        if (token === '@recolor') continue;
                        const resolvedCell = (typeof token === 'string' && token.startsWith('@custom:'))
                        ? customSheets[token.slice(8)]
                        : token;
                        if (State.isCellCustom(resolvedCell)) {
                            State.cellAssignments[key] = resolvedCell;
                            customUrlPromises.push(ImageLoader.loadExternalCORS(resolvedCell));
                        } else if (slugToIdx.has(resolvedCell)) {
                            const idx = slugToIdx.get(resolvedCell);
                            State.cellAssignments[key] = idx;
                            usedIndices.add(idx);
                        }
                    }
                }

                if (saved.extras) {
                    for (const [file, token] of Object.entries(saved.extras)) {
                        if (token === '@recolor') continue;
                        const resolved = deserializeAssignment(token, slugToIdx);
                        State.extraAssignments[file] = resolved;
                        if (State.isCustomUrlAssignment(resolved)) {
                            customUrlPromises.push(ImageLoader.loadExternalCORS(resolved));
                        }
                    }
                }

                if (saved.customBaselineExtras) {
                    State.customBaselineExtras = {};
                    for (const [file, token] of Object.entries(saved.customBaselineExtras)) {
                        State.customBaselineExtras[file] = deserializeAssignment(token, slugToIdx);
                    }
                }

                Object.values(State.cellAssignments).forEach(v => {
                    if (typeof v === 'number') usedIndices.add(v);
                });

                await Promise.all([
                    ...Array.from(usedIndices).map(idx => ImageLoader.loadPackImage(State.packs[idx])),
                    ...customUrlPromises
                ]);

                if (cellItemsToBake.length > 0 || extraItemsToBake.length > 0) {
                    const { bakedCells, bakedExtras } = await CanvasEngine.bakeRecoloredAssets({
                        cellItems: cellItemsToBake,
                        extraItems: extraItemsToBake
                    });
                    bakedCells.forEach(({ x, y, dataUrl }) => {
                        State.cellAssignments[`${x},${y}`] = dataUrl;
                    });
                    bakedExtras.forEach(({ file, dataUrl }) => {
                        State.extraAssignments[file] = dataUrl;
                    });
                }
            } catch (_) {}

            // Guarantee no cell is ever undefined/unloaded
            await ImageLoader.loadPackImage(State.basePack);
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const key = `${x},${y}`;
                    const v = State.cellAssignments[key];
                    if (v === undefined || v === null || (typeof v === 'number' && !State.packs[v]?.img)) {
                        State.cellAssignments[key] = State.basePackIndex;
                    }
                }
            }
        }


        let presetsCache = null;

        function getPresets() {
            if (presetsCache) return presetsCache.map(p => ({ ...p }));
            try {
                const raw = localStorage.getItem(Config.PRESETS_KEY);
                const parsed = raw ? JSON.parse(raw) : [];
                const list = Array.isArray(parsed) ? parsed : [];
                const sampleDefs = Config.SAMPLE_PRESETS || [];
                const sampleById = new Map(sampleDefs.map(s => [s.sampleId, s]));
                let changed = false;

                // Keep existing sample definitions synced if updated in script
                for (let i = 0; i < list.length; i++) {
                    const sid = list[i].sampleId;
                    if (sid && sampleById.has(sid)) {
                        const def = sampleById.get(sid);
                        if (list[i].code !== def.code || list[i].name !== def.name) {
                            list[i] = { ...list[i], name: def.name, code: def.code };
                            changed = true;
                        }
                    }
                }

                // Sync & order sample presets to match Config.SAMPLE_PRESETS while preserving user presets
                const existingById = new Map(list.filter(p => p.sampleId).map(p => [p.sampleId, p]));
                const userPresets = list.filter(p => !p.sampleId);
                const orderedSamples = sampleDefs.map(def => {
                    const existing = existingById.get(def.sampleId);
                    if (!existing) {
                        changed = true;
                        return { ...def, group: Config.SAMPLE_GROUP_NAME || 'Samples' };
                    }
                    return existing;
                });
                const rebuilt = [...userPresets, ...orderedSamples];
                if (rebuilt.length !== list.length || rebuilt.some((item, idx) => item !== list[idx])) {
                    list.length = 0;
                    list.push(...rebuilt);
                    changed = true;
                }

                presetsCache = list;
                if (changed || raw === null) {
                    localStorage.setItem(Config.PRESETS_KEY, JSON.stringify(list));
                }
            } catch (_) {
                presetsCache = [];
            }
            return presetsCache.map(p => ({ ...p }));
        }

        function isSamplesHidden() {
            try { return localStorage.getItem(Config.SAMPLE_HIDDEN_KEY) === 'true'; } catch (_) { return false; }
        }

        function setSamplesHidden(hidden) {
            try { localStorage.setItem(Config.SAMPLE_HIDDEN_KEY, String(Boolean(hidden))); } catch (_) {}
        }

        function isSamplePresetShadowed(sampleItem, allPresets = getPresets()) {
            if (!sampleItem?.sampleId) return false;
            const sampleCode = (sampleItem.code || '').trim();
            const sampleName = (sampleItem.name || '').trim().toLowerCase();
            return allPresets.some(p => !p.sampleId && (
                p.fromSampleId === sampleItem.sampleId ||
                (sampleCode && (p.code || '').trim() === sampleCode) ||
                (sampleName && (p.name || '').trim().toLowerCase() === sampleName)
            ));
        }

        function setPresets(list) {
            presetsCache = Array.isArray(list) ? list.map(p => ({ ...p })) : [];
            try { localStorage.setItem(Config.PRESETS_KEY, JSON.stringify(presetsCache)); } catch (_) {}
        }

        function getPresetGroups() {
            const sampleGrp = Config.SAMPLE_GROUP_NAME || 'Samples';
            const hasSamples = (Config.SAMPLE_PRESETS || []).length > 0;
            const fallback = {
                order: hasSamples ? ['Favorites', 'General', sampleGrp] : ['Favorites', 'General'],
                collapsed: {}
            };
            try {
                const raw = localStorage.getItem(Config.PRESET_GROUPS_KEY);
                if (!raw) return fallback;
                const parsed = JSON.parse(raw);
                const order = Array.isArray(parsed?.order) && parsed.order.length ? parsed.order : ['Favorites', 'General'];
                if (!order.includes('General')) order.push('General');
                return {
                    order,
                    collapsed: (parsed?.collapsed && typeof parsed.collapsed === 'object') ? parsed.collapsed : {}
                };
            } catch (_) {
                return fallback;
            }
        }

        function setPresetGroups(meta) {
            try { localStorage.setItem(Config.PRESET_GROUPS_KEY, JSON.stringify(meta)); } catch (_) {}
        }

        function getPresetBins() {
            const fallback = [{ group: 'Favorites', icon: '★' }];
            try {
                const raw = localStorage.getItem(Config.PRESET_BINS_KEY);
                const parsed = raw ? JSON.parse(raw) : null;
                return Array.isArray(parsed) && parsed.length ? parsed : fallback;
            } catch (_) {
                return fallback;
            }
        }

        function setPresetBins(bins) {
            try { localStorage.setItem(Config.PRESET_BINS_KEY, JSON.stringify(bins)); } catch (_) {}
        }

        async function computeCanvasHash(canvas) {
            try {
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const digest = await crypto.subtle.digest('SHA-256', imgData.data);
                return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
            } catch (_) {
                return null;
            }
        }

        function getUrlCache() {
            try {
                const raw = localStorage.getItem(Config.URL_CACHE_KEY);
                const parsed = raw ? JSON.parse(raw) : {};
                return (parsed && typeof parsed === 'object') ? parsed : {};
            } catch (_) {
                return {};
            }
        }

        function getCachedUrlForHash(hash) {
            if (!hash) return null;
            return getUrlCache()[hash] || null;
        }

        function removeCachedUrl(deadUrl) {
            if (!deadUrl || State.isLocalDataUrl(deadUrl)) return;
            try {
                const cache = getUrlCache();
                let changed = false;
                for (const [h, u] of Object.entries(cache)) {
                    if (u === deadUrl) {
                        delete cache[h];
                        changed = true;
                    }
                }
                if (changed) localStorage.setItem(Config.URL_CACHE_KEY, JSON.stringify(cache));
            } catch (_) {}
        }

        function saveCachedUrlForHash(hash, url) {
            if (!hash || !url || State.isLocalDataUrl(url)) return;
            try {
                const cache = getUrlCache();
                delete cache[hash];
                cache[hash] = url;
                const keys = Object.keys(cache);
                if (keys.length > 250) delete cache[keys[0]];
                localStorage.setItem(Config.URL_CACHE_KEY, JSON.stringify(cache));
            } catch (_) {}
        }

        async function upgradeMatchingPresetWithUrl(url, replacedOldUrl = null) {
            if (!url || State.isLocalDataUrl(url)) return;
            const bareCurrentCode = await ShareCodec.encode();
            const activePresetName = State.presetBaseline?.name || null;
            const presets = getPresets();
            let changed = false;

            for (const p of presets) {
                if (p.sampleId) continue;
                let presetTouched = false;

                if (replacedOldUrl && p.customTilesUrl === replacedOldUrl) {
                    p.customTilesUrl = url;
                    delete p.noCustomUrl;
                    presetTouched = true;
                    changed = true;
                }

                const barePresetCode = await ShareCodec.withEmbeddedName(p.code, '');
                const nameMatches = activePresetName && p.name === activePresetName;
                if (barePresetCode === bareCurrentCode || nameMatches) {
                    const namedCode = await ShareCodec.encode(p.name);
                    if (p.customTilesUrl !== url) {
                        p.customTilesUrl = url;
                        delete p.noCustomUrl;
                        changed = true;
                    }
                    if (p.code !== namedCode) {
                        p.code = namedCode;
                        changed = true;
                    }
                } else if (presetTouched && p.code) {
                    const upgradedCode = await ShareCodec.withEmbeddedName(p.code, p.name, url);
                    if (upgradedCode && upgradedCode !== p.code) {
                        p.code = upgradedCode;
                        changed = true;
                    }
                }
            }
            if (changed) setPresets(presets);
        }

        let cacheSeeded = false;
        async function seedUrlCacheFromPresets() {
            if (cacheSeeded) return;
            cacheSeeded = true;
            const presets = getPresets();
            const existingUrls = new Set(Object.values(getUrlCache()));
            let tempCanvas = null;
            let tempCtx = null;
            let presetsUpdated = false;

            for (const p of presets) {
                let url = p.customTilesUrl || null;
                if (url && p.noCustomUrl) {
                    delete p.noCustomUrl;
                    presetsUpdated = true;
                }
                if (!url && !p.noCustomUrl && p.code) {
                    const decoded = await ShareCodec.decode(p.code);
                    if (decoded?.data?.u) {
                        url = decoded.data.u;
                        p.customTilesUrl = url;
                        presetsUpdated = true;
                    } else if (decoded?.ok && !decoded.data?.c && !decoded.data?.rc) {
                        p.noCustomUrl = true;
                        presetsUpdated = true;
                    }
                }
                if (!url || State.isLocalDataUrl(url)) continue;

                const isCatbox = /^https:\/\/files\.catbox\.moe\//i.test(url);
                if (isCatbox && existingUrls.has(url)) continue;

                const img = await ImageLoader.loadExternalCORS(url);
                if (!img) continue;
                if (!tempCanvas) {
                    tempCanvas = document.createElement('canvas');
                    tempCanvas.width = Config.COLS * Config.TILE_SIZE;
                    tempCanvas.height = Config.ROWS * Config.TILE_SIZE;
                    tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
                }
                tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
                tempCtx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
                const hash = await computeCanvasHash(tempCanvas);

                if (isCatbox) {
                    if (hash) {
                        saveCachedUrlForHash(hash, url);
                        existingUrls.add(url);
                    }
                    continue;
                }

                // Non-Catbox URL (Imgur / iili.io): check if Catbox URL is already cached for this hash, or quietly try upgrading once every 12h
                const cachedForHash = hash ? getCachedUrlForHash(hash) : null;
                if (cachedForHash && /^https:\/\/files\.catbox\.moe\//i.test(cachedForHash)) {
                    p.customTilesUrl = cachedForHash;
                    delete p.noCustomUrl;
                    if (p.code) p.code = await ShareCodec.withEmbeddedName(p.code, p.name, cachedForHash);
                    presetsUpdated = true;
                    continue;
                }

                if (hash && !existingUrls.has(url)) {
                    saveCachedUrlForHash(hash, url);
                    existingUrls.add(url);
                }

                if (typeof GM_xmlhttpRequest === 'function' && !seedUrlCacheFromPresets._triedBgUpgrade) {
                    const cooldownKey = 'tp_rpg_catbox_retry_ts_' + url.slice(-16);
                    let lastTry = 0;
                    try { lastTry = Number(localStorage.getItem(cooldownKey)) || 0; } catch (_) {}
                    if (Date.now() - lastTry > 12 * 60 * 60 * 1000) {
                        seedUrlCacheFromPresets._triedBgUpgrade = true;
                        try { localStorage.setItem(cooldownKey, String(Date.now())); } catch (_) {}
                        const blob = await CanvasEngine.canvasToBlob(tempCanvas);
                        if (blob) {
                            const form = new FormData();
                            form.append('reqtype', 'fileupload');
                            form.append('fileToUpload', new File([blob], 'tiles.png', { type: 'image/png' }), 'tiles.png');
                            GM_xmlhttpRequest({
                                method: 'POST',
                                url: ['https:/', 'catbox.moe', 'user', 'api.php'].join('/'),
                                data: form,
                                timeout: 25000,
                                onload: async res => {
                                    const cbUrl = String(res.responseText || '').trim();
                                    if (res.status >= 200 && res.status < 300 && /^https:\/\/files\.catbox\.moe\/.+\.png$/i.test(cbUrl)) {
                                        await applyBackgroundCatboxUpgrade({ filename: 'tiles.png', resolvedUrl: url, hash }, cbUrl, { resubmitProfile: false });
                                        try { localStorage.removeItem(cooldownKey); } catch (_) {}
                                    }
                                }
                            });
                        }
                    }
                }
            }

            if (presetsUpdated) setPresets(presets);
        }

        async function applyBackgroundCatboxUpgrade(targetEntry, catboxUrl, { resubmitProfile = false } = {}) {
            if (!catboxUrl || !targetEntry) return;
            const oldUrl = targetEntry.resolvedUrl;
            targetEntry.resolvedUrl = catboxUrl;
            if (oldUrl && oldUrl !== catboxUrl) removeCachedUrl(oldUrl);
            if (targetEntry.hash) saveCachedUrlForHash(targetEntry.hash, catboxUrl);

            let stateChanged = false;
            if (targetEntry.filename === 'tiles.png') {
                if (State.basePack?.slug === Config.CUSTOM_SLUG && (State.basePack.url === oldUrl || State.isLocalDataUrl(State.basePack.url))) {
                    State.basePack.url = catboxUrl;
                    stateChanged = true;
                }
                await upgradeMatchingPresetWithUrl(catboxUrl, oldUrl);
            } else if (targetEntry.filename) {
                if (targetEntry.filename in State.extraAssignments && (State.extraAssignments[targetEntry.filename] === oldUrl || State.isLocalDataUrl(State.extraAssignments[targetEntry.filename]))) {
                    State.extraAssignments[targetEntry.filename] = catboxUrl;
                    State.clearExtraRecolor(targetEntry.filename);
                    stateChanged = true;
                }
                if (targetEntry.filename in State.customBaselineExtras && State.customBaselineExtras[targetEntry.filename] === oldUrl) {
                    State.customBaselineExtras[targetEntry.filename] = catboxUrl;
                    stateChanged = true;
                }
            }

            if (oldUrl) {
                for (const meta of Object.values(State.recolorMeta || {})) {
                    if (meta && meta.source === oldUrl) {
                        meta.source = catboxUrl;
                        stateChanged = true;
                    }
                }
                if (State.presetBaseline) {
                    for (const [k, v] of Object.entries(State.presetBaseline.extras || {})) {
                        if (v === oldUrl) {
                            State.presetBaseline.extras[k] = catboxUrl;
                            stateChanged = true;
                        }
                    }
                    for (const meta of Object.values(State.presetBaseline.recolorMeta || {})) {
                        if (meta && meta.source === oldUrl) {
                            meta.source = catboxUrl;
                            stateChanged = true;
                        }
                    }
                }
            }
            if (stateChanged) saveState();
            window.dispatchEvent(new CustomEvent('tp-workshop-url-upgraded', { detail: { filename: targetEntry.filename, url: catboxUrl, oldUrl } }));

            console.info(`[Texture Workshop] Upgraded ${targetEntry.filename} to Catbox:`, catboxUrl);

            if (resubmitProfile && targetEntry.formLabel && !/^\/game(?:$|[/?#])/.test(window.location.pathname)) {
                try {
                    await ProfileSync.submitFieldValues({ [targetEntry.formLabel]: catboxUrl });
                } catch (_) {}
            }
        }

        return { assignBaseExtras, saveState, setOnQuotaExceeded, loadSavedStateOrDefault, getPresets, setPresets, isSamplesHidden, setSamplesHidden, isSamplePresetShadowed, getPresetGroups, setPresetGroups, getPresetBins, setPresetBins, computeCanvasHash, getCachedUrlForHash, removeCachedUrl, saveCachedUrlForHash, upgradeMatchingPresetWithUrl, applyBackgroundCatboxUpgrade, seedUrlCacheFromPresets };
    })();

    // =========================================================================
    // 7. CANVAS RENDERING & BLOB EXPORT ENGINE
    // =========================================================================
    const CanvasEngine = (() => {
        const compositeCanvas = document.createElement('canvas');
        compositeCanvas.width = Config.COLS * Config.TILE_SIZE;
        compositeCanvas.height = Config.ROWS * Config.TILE_SIZE;
        const compositeCtx = compositeCanvas.getContext('2d', { willReadFrequently: true });
        compositeCtx.imageSmoothingEnabled = false;

        const customCellImgCache = new Map();
        let onCustomImgLoaded = null;
        let onCompositeRebuilt = null;

        function setOnCustomImgLoaded(cb) {
            onCustomImgLoaded = cb;
        }

        function setOnCompositeRebuilt(cb) {
            onCompositeRebuilt = cb;
        }

        function registerCustomCellImage(dataUrl, img, box = null) {
            if (!dataUrl || !img) return;
            customCellImgCache.set(dataUrl, {
                img,
                minX: box ? box.minX : 0,
                minY: box ? box.minY : 0
            });
        }

        function rebuildComposite() {
            cachedFloorPattern = null;
            compositeCtx.clearRect(0, 0, compositeCanvas.width, compositeCanvas.height);
            const pendingCustomUrls = new Set();

            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const val = State.cellAssignments[`${x},${y}`];
                    if (State.isCellCustom(val)) {
                        const entry = customCellImgCache.get(val);
                        if (entry && entry.img) {
                            const sx = (x - entry.minX) * Config.TILE_SIZE;
                            const sy = (y - entry.minY) * Config.TILE_SIZE;
                            compositeCtx.drawImage(
                                entry.img,
                                sx, sy, Config.TILE_SIZE, Config.TILE_SIZE,
                                x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE
                            );
                        } else {
                            pendingCustomUrls.add(val);
                        }
                        continue;
                    }
                    const pack = State.packs[val];
                    if (!pack || !pack.img) continue;
                    compositeCtx.drawImage(
                        pack.img,
                        x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE,
                        x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE
                    );
                }
            }

            if (pendingCustomUrls.size > 0) {
                const notifyCb = onCustomImgLoaded;
                pendingCustomUrls.forEach(url => {
                    ImageLoader.loadExternalCORS(url).then(async loaded => {
                        if (loaded) {
                            if (typeof loaded.decode === 'function') {
                                try { await loaded.decode(); } catch (_) {}
                            }
                            if (!customCellImgCache.has(url)) {
                                customCellImgCache.set(url, { img: loaded, minX: 0, minY: 0 });
                            }
                            rebuildComposite();
                            if (notifyCb) notifyCb();
                        }
                    });
                });
            }
            if (onCompositeRebuilt) onCompositeRebuilt();
        }

        const tintScratch = document.createElement('canvas');
        const tintScratchCtx = tintScratch.getContext('2d');
        const maskScratch = document.createElement('canvas');
        const maskScratchCtx = maskScratch.getContext('2d');

        function applyColorFilterToCanvas(sourceCanvas, targetCtx, width, height, { hue = 0, sat = 100, bright = 100, contrast = 100, tintColor = '#ffd700', tintAlpha = 0 }) {
            targetCtx.save();
            targetCtx.clearRect(0, 0, width, height);
            targetCtx.filter = `hue-rotate(${hue}deg) saturate(${sat}%) brightness(${bright}%) contrast(${contrast}%)`;
            targetCtx.drawImage(sourceCanvas, 0, 0, width, height);
            targetCtx.filter = 'none';

            if (tintAlpha > 0.001) {
                if (tintScratch.width !== width || tintScratch.height !== height) {
                    tintScratch.width = width;
                    tintScratch.height = height;
                } else {
                    tintScratchCtx.clearRect(0, 0, width, height);
                }
                tintScratchCtx.drawImage(targetCtx.canvas, 0, 0);
                tintScratchCtx.globalCompositeOperation = 'source-in';
                tintScratchCtx.fillStyle = tintColor;
                tintScratchCtx.fillRect(0, 0, width, height);
                tintScratchCtx.globalCompositeOperation = 'source-over';

                targetCtx.globalCompositeOperation = 'color';
                targetCtx.globalAlpha = Math.min(1, Math.max(0, tintAlpha));
                targetCtx.drawImage(tintScratch, 0, 0);
                targetCtx.globalCompositeOperation = 'source-over';
                targetCtx.globalAlpha = 1;
            }
            targetCtx.restore();
        }

        function applyCircleMask(targetCtx, width, height, { radius = 19, isMarsBall = false, marsOrigin = null } = {}) {
            const feather = 0.75;
            if (maskScratch.width !== width || maskScratch.height !== height) {
                maskScratch.width = width;
                maskScratch.height = height;
            } else {
                maskScratchCtx.clearRect(0, 0, width, height);
            }

            const drawMaskCircle = (cx, cy, r) => {
                const innerR = Math.max(0, r - feather);
                const grad = maskScratchCtx.createRadialGradient(cx, cy, innerR, cx, cy, r);
                grad.addColorStop(0, 'rgba(0,0,0,1)');
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                maskScratchCtx.fillStyle = grad;
                maskScratchCtx.beginPath();
                maskScratchCtx.arc(cx, cy, r, 0, Math.PI * 2);
                maskScratchCtx.fill();
            };

            if (isMarsBall) {
                const T = Config.TILE_SIZE;
                const cx = marsOrigin ? marsOrigin.x : 13 * T;
                const cy = marsOrigin ? marsOrigin.y : 10 * T;
                drawMaskCircle(cx, cy, radius * 2);
            } else {
                const tileDim = Config.TILE_SIZE;
                for (let y = 0; y < height; y += tileDim) {
                    for (let x = 0; x < width; x += tileDim) {
                        drawMaskCircle(x + tileDim / 2, y + tileDim / 2, radius);
                    }
                }
            }

            targetCtx.save();
            targetCtx.globalCompositeOperation = 'destination-in';
            targetCtx.drawImage(maskScratch, 0, 0);
            targetCtx.restore();
        }

        function parseOverlayMask(mode) {
            if (typeof mode === 'number') return mode & 0x1f;
            if (!mode || mode === 'none') return 0;
            if (mode === 'grid') return 1;
            if (mode === 'cross') return 2;
            if (mode === 'diag') return 4;
            if (mode === 'star') return 6;
            if (mode === 'dots') return 8;
            if (mode === 'deg30') return 16;
            let mask = 0;
            const parts = String(mode).split('+');
            if (parts.includes('grid')) mask |= 1;
            if (parts.includes('cross')) mask |= 2;
            if (parts.includes('diag')) mask |= 4;
            if (parts.includes('dots')) mask |= 8;
            if (parts.includes('deg30')) mask |= 16;
            return mask;
        }

        function applyTileOverlay(targetCtx, width, height, { mode = 'none', color = '#ffffff', colors = null, alphas = null, widths = null, dashes = null, alpha = 28, thickness = 1, outline = false } = {}) {
            const mask = parseOverlayMask(mode);
            if (!mask) return;
            const T = Config.TILE_SIZE;
            const mid = T / 2;
            const fallbackAlpha = Math.min(1, Math.max(0, Number(alpha) / 100));
            const fallbackLw = Math.max(0.5, Math.min(4, Number(thickness) || 1));
            const fallbackCol = color || '#ffffff';

            const getCol = id => (colors && colors[id]) || fallbackCol;
            const getAlpha = id => (alphas && alphas[id] !== undefined) ? Math.min(1, Math.max(0, Number(alphas[id]) / 100)) : fallbackAlpha;
            const getLw = id => (widths && widths[id] !== undefined) ? Math.max(0.5, Math.min(4, Number(widths[id]) || 1)) : fallbackLw;
            const getDashPattern = (id, lw) => {
                const dVal = Number(dashes?.[id]) || 0; // 0 = solid, 1..100 = sparse..dense dots
                if (dVal <= 0) return [];
                const dotLen = Math.max(1, lw);
                const gapLen = Math.max(1.5, Math.round((12 - (dVal / 100) * 10) * 2) / 2);
                return [dotLen, gapLen];
            };

            const strokePass = (id, traceFn, tx, ty) => {
                const a = getAlpha(id);
                if (a <= 0) return;
                const lw = getLw(id);
                const strokeCol = getCol(id);
                const dashArr = getDashPattern(id, lw);
                targetCtx.setLineDash(dashArr);
                targetCtx.lineDashOffset = 0;
                if (outline) {
                    targetCtx.beginPath();
                    traceFn(targetCtx, tx, ty, lw);
                    targetCtx.strokeStyle = '#000000';
                    targetCtx.globalAlpha = a * 0.75;
                    targetCtx.lineWidth = lw + 2;
                    targetCtx.stroke();
                }
                targetCtx.beginPath();
                traceFn(targetCtx, tx, ty, lw);
                targetCtx.strokeStyle = strokeCol;
                targetCtx.globalAlpha = a;
                targetCtx.lineWidth = lw;
                targetCtx.stroke();
                targetCtx.setLineDash([]);
            };

            // Seamless multi-tile ~30°/60° (2:1 & 1:2 lattice) sightlines — aligns pixel-for-pixel across every tile seam
            const traceContinuous30 = (ctx, x, y) => {
                // +26.57° (1x + 2y = k·T)
                ctx.moveTo(x, y + mid); ctx.lineTo(x + T, y);
                ctx.moveTo(x, y + T); ctx.lineTo(x + T, y + mid);
                // -26.57° (1x - 2y = k·T)
                ctx.moveTo(x, y); ctx.lineTo(x + T, y + mid);
                ctx.moveTo(x, y + mid); ctx.lineTo(x + T, y + T);
                // +63.43° (2x + 1y = k·T)
                ctx.moveTo(x + mid, y); ctx.lineTo(x, y + T);
                ctx.moveTo(x + T, y); ctx.lineTo(x + mid, y + T);
                // -63.43° (2x - 1y = k·T)
                ctx.moveTo(x, y); ctx.lineTo(x + mid, y + T);
                ctx.moveTo(x + mid, y); ctx.lineTo(x + T, y + T);
            };

            targetCtx.save();
            targetCtx.lineCap = 'butt';
            targetCtx.lineJoin = 'miter';

            for (let ty = 0; ty < height; ty += T) {
                for (let tx = 0; tx < width; tx += T) {
                    targetCtx.save();
                    targetCtx.beginPath();
                    targetCtx.rect(tx, ty, T, T);
                    targetCtx.clip();

                    if (mask & 1) {
                        strokePass('grid', (ctx, x, y, lw) => {
                            const inset = lw / 2;
                            ctx.rect(x + inset, y + inset, T - lw, T - lw);
                        }, tx, ty);
                    }
                    if (mask & 2) {
                        strokePass('cross', (ctx, x, y) => {
                            ctx.moveTo(x + mid, y); ctx.lineTo(x + mid, y + T);
                            ctx.moveTo(x, y + mid); ctx.lineTo(x + T, y + mid);
                        }, tx, ty);
                    }
                    if (mask & 4) {
                        strokePass('diag', (ctx, x, y) => {
                            ctx.moveTo(x, y); ctx.lineTo(x + T, y + T);
                            ctx.moveTo(x + T, y); ctx.lineTo(x, y + T);
                        }, tx, ty);
                    }
                    if (mask & 16) {
                        strokePass('deg30', traceContinuous30, tx, ty);
                    }
                    if (mask & 8) {
                        const a = getAlpha('dots');
                        if (a > 0) {
                            const r = Math.max(1, getLw('dots'));
                            const corners = [[tx + r, ty + r], [tx + T - r, ty + r], [tx + r, ty + T - r], [tx + T - r, ty + T - r]];
                            if (outline) {
                                targetCtx.globalAlpha = a * 0.75;
                                targetCtx.fillStyle = '#000000';
                                corners.forEach(([cx, cy]) => {
                                    targetCtx.beginPath();
                                    targetCtx.arc(cx, cy, r + 1, 0, Math.PI * 2);
                                    targetCtx.fill();
                                });
                            }
                            targetCtx.globalAlpha = a;
                            targetCtx.fillStyle = getCol('dots');
                            corners.forEach(([cx, cy]) => {
                                targetCtx.beginPath();
                                targetCtx.arc(cx, cy, r, 0, Math.PI * 2);
                                targetCtx.fill();
                            });
                        }
                    }

                    targetCtx.restore();
                }
            }
            targetCtx.restore();
        }

        function strokePerimeter(ctx, cells) {
            const set = new Set(cells.map(([x, y]) => `${x},${y}`));
            const T = Config.TILE_SIZE;
            const buildPath = () => {
                ctx.beginPath();
                cells.forEach(([x, y]) => {
                    const px = x * T, py = y * T;
                    if (!set.has(`${x},${y - 1}`)) { ctx.moveTo(px, py + 1); ctx.lineTo(px + T, py + 1); }
                    if (!set.has(`${x},${y + 1}`)) { ctx.moveTo(px, py + T - 1); ctx.lineTo(px + T, py + T - 1); }
                    if (!set.has(`${x - 1},${y}`)) { ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py + T); }
                    if (!set.has(`${x + 1},${y}`)) { ctx.moveTo(px + T - 1, py); ctx.lineTo(px + T - 1, py + T); }
                });
            };

            const origStroke = ctx.strokeStyle;
            const origWidth = ctx.lineWidth || 2;

            ctx.save();
            buildPath();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
            ctx.lineWidth = origWidth + 2;
            ctx.lineJoin = 'round';
            ctx.stroke();

            buildPath();
            ctx.strokeStyle = origStroke;
            ctx.lineWidth = origWidth;
            ctx.shadowColor = typeof origStroke === 'string' ? origStroke : 'rgba(255, 215, 0, 0.8)';
            ctx.shadowBlur = 6;
            ctx.stroke();
            ctx.restore();
        }

        function getBoundingBox(cells) {
            let minX = Config.COLS, minY = Config.ROWS, maxX = 0, maxY = 0;
            cells.forEach(([x, y]) => {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
            });
            return { minX, minY, w: maxX - minX + 1, h: maxY - minY + 1 };
        }

        function getPreviewScale(cells, maxDimPx = 320, defaultScale = 2) {
            const box = getBoundingBox(cells);
            const longest = Math.max(box.w, box.h) * Config.TILE_SIZE;
            return longest * defaultScale > maxDimPx ? maxDimPx / longest : defaultScale;
        }

        function renderCellsPreview(cells, sourceImg, scale = 1) {
            const box = getBoundingBox(cells);
            const T = Config.TILE_SIZE;
            const canvas = document.createElement('canvas');
            canvas.width = box.w * T;
            canvas.height = box.h * T;

            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            cells.forEach(([x, y]) => {
                ctx.drawImage(
                    sourceImg,
                    x * T, y * T, T, T,
                    (x - box.minX) * T, (y - box.minY) * T, T, T
                );
            });

            Object.assign(canvas.style, {
                display: 'block',
                flexShrink: '0',
                width: `${Math.round(canvas.width * scale)}px`,
                height: `${Math.round(canvas.height * scale)}px`,
                imageRendering: 'pixelated'
            });
            return canvas;
        }

        const pngCrcTable = (() => {
            const t = new Uint32Array(256);
            for (let i = 0; i < 256; i++) {
                let c = i;
                for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
                t[i] = c;
            }
            return t;
        })();

        function makePngChunk(typeStr, dataBytes) {
            const len = dataBytes.length;
            const out = new Uint8Array(12 + len);
            const dv = new DataView(out.buffer);
            dv.setUint32(0, len, false);
            for (let i = 0; i < 4; i++) out[4 + i] = typeStr.charCodeAt(i);
            out.set(dataBytes, 8);
            let crc = 0xffffffff;
            for (let i = 4; i < 8 + len; i++) {
                crc = pngCrcTable[(crc ^ out[i]) & 0xff] ^ (crc >>> 8);
            }
            dv.setUint32(8 + len, (crc ^ 0xffffffff) >>> 0, false);
            return out;
        }

        async function zlibCompress(rawBytes) {
            if (typeof CompressionStream === 'undefined') return null;
            try {
                const cs = new CompressionStream('deflate');
                const w = cs.writable.getWriter();
                w.write(rawBytes);
                w.close();
                return new Uint8Array(await new Response(cs.readable).arrayBuffer());
            } catch (_) {
                return null;
            }
        }

        async function canvasToBlob(canvas) {
            const fallbackBlob = () => new Promise(resolve => {
                try {
                    canvas.toBlob(blob => resolve(blob), 'image/png');
                } catch (_) {
                    resolve(null);
                }
            });

            if (typeof CompressionStream === 'undefined' || !canvas?.width || !canvas?.height) {
                return fallbackBlob();
            }

            try {
                const w = canvas.width;
                const h = canvas.height;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                const rgba = ctx.getImageData(0, 0, w, h).data;
                const pxCount = w * h;

                // Scan for <= 256 unique RGBA colors for lossless 8-bit indexed PNG (PLTE + tRNS)
                const paletteMap = new Map();
                const paletteCols = [];
                const indexed = new Uint8Array(pxCount);
                let canIndex = true;

                for (let i = 0, p = 0; i < pxCount; i++, p += 4) {
                    const a = rgba[p + 3];
                    const key = a === 0 ? 0 : (((rgba[p] << 24) | (rgba[p + 1] << 16) | (rgba[p + 2] << 8) | a) >>> 0);
                    let idx = paletteMap.get(key);
                    if (idx === undefined) {
                        if (paletteCols.length >= 256) {
                            canIndex = false;
                            break;
                        }
                        idx = paletteCols.length;
                        paletteMap.set(key, idx);
                        paletteCols.push(a === 0 ? [0, 0, 0, 0] : [rgba[p], rgba[p + 1], rgba[p + 2], a]);
                    }
                    indexed[i] = idx;
                }

                const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

                if (canIndex && paletteCols.length > 0) {
                    const stride = 1 + w;
                    const scanlines = new Uint8Array(h * stride);
                    for (let y = 0; y < h; y++) {
                        scanlines[y * stride] = 0;
                        scanlines.set(indexed.subarray(y * w, (y + 1) * w), y * stride + 1);
                    }
                    const idatData = await zlibCompress(scanlines);
                    if (idatData) {
                        const ihdr = new Uint8Array(13);
                        const idv = new DataView(ihdr.buffer);
                        idv.setUint32(0, w, false);
                        idv.setUint32(4, h, false);
                        ihdr[8] = 8; // 8-bit depth
                        ihdr[9] = 3; // indexed-color
                        const plte = new Uint8Array(paletteCols.length * 3);
                        const trns = new Uint8Array(paletteCols.length);
                        let hasAlpha = false;
                        paletteCols.forEach(([r, g, b, a], idx) => {
                            plte[idx * 3] = r;
                            plte[idx * 3 + 1] = g;
                            plte[idx * 3 + 2] = b;
                            trns[idx] = a;
                            if (a < 255) hasAlpha = true;
                        });
                        const chunks = [
                            sig,
                            makePngChunk('IHDR', ihdr),
                            makePngChunk('PLTE', plte),
                            ...(hasAlpha ? [makePngChunk('tRNS', trns)] : []),
                            makePngChunk('IDAT', idatData),
                            makePngChunk('IEND', new Uint8Array(0))
                        ];
                        return new Blob(chunks, { type: 'image/png' });
                    }
                }

                // Truecolor RGBA with Paeth predictor filter (filter=4) + full deflate compression
                const rowBytes = w * 4;
                const stride = 1 + rowBytes;
                const scanlines = new Uint8Array(h * stride);
                for (let y = 0; y < h; y++) {
                    const rowOff = y * stride;
                    const srcOff = y * rowBytes;
                    const prevOff = (y - 1) * rowBytes;
                    scanlines[rowOff] = 4; // Paeth filter
                    for (let x = 0; x < rowBytes; x++) {
                        const raw = rgba[srcOff + x];
                        const a = x >= 4 ? rgba[srcOff + x - 4] : 0;
                        const b = y > 0 ? rgba[prevOff + x] : 0;
                        const c = (y > 0 && x >= 4) ? rgba[prevOff + x - 4] : 0;
                        const p = a + b - c;
                        const pa = p >= a ? p - a : a - p;
                        const pb = p >= b ? p - b : b - p;
                        const pc = p >= c ? p - c : c - p;
                        const pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
                        scanlines[rowOff + 1 + x] = (raw - pr) & 0xff;
                    }
                }
                const idatData = await zlibCompress(scanlines);
                if (idatData) {
                    const ihdr = new Uint8Array(13);
                    const idv = new DataView(ihdr.buffer);
                    idv.setUint32(0, w, false);
                    idv.setUint32(4, h, false);
                    ihdr[8] = 8;
                    ihdr[9] = 6; // RGBA
                    const chunks = [
                        sig,
                        makePngChunk('IHDR', ihdr),
                        makePngChunk('IDAT', idatData),
                        makePngChunk('IEND', new Uint8Array(0))
                    ];
                    const optBlob = new Blob(chunks, { type: 'image/png' });
                    const nativeBlob = await fallbackBlob();
                    return (nativeBlob && nativeBlob.size < optBlob.size) ? nativeBlob : optBlob;
                }
            } catch (_) {}

            return fallbackBlob();
        }

        function imageToBlob(img) {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            return canvasToBlob(c);
        }

        let bgMode = (() => {
            try {
                const saved = localStorage.getItem(Config.PREVIEW_BG_KEY);
                return ['dark', 'floor', 'light'].includes(saved) ? saved : 'dark';
            } catch (_) {
                return 'dark';
            }
        })();

        let cachedFloorPattern = null;
        let cachedFloorTileKey = '';

        function drawBackdrop(targetCtx, w, h) {
            if (bgMode === 'floor') {
                const T = Config.TILE_SIZE;
                const floorKey = String(State.cellAssignments['13,4']);
                if (!cachedFloorPattern || cachedFloorTileKey !== floorKey) {
                    const tileC = document.createElement('canvas');
                    tileC.width = T;
                    tileC.height = T;
                    tileC.getContext('2d').drawImage(compositeCanvas, 13 * T, 4 * T, T, T, 0, 0, T, T);
                    cachedFloorPattern = targetCtx.createPattern(tileC, 'repeat');
                    cachedFloorTileKey = floorKey;
                }
                if (cachedFloorPattern) {
                    targetCtx.fillStyle = cachedFloorPattern;
                    targetCtx.fillRect(0, 0, w, h);
                }
            } else {
                targetCtx.fillStyle = bgMode === 'light' ? '#d4d4d4' : '#121212';
                targetCtx.fillRect(0, 0, w, h);
            }
        }

        async function bakeRecoloredAssets({ cellItems = [], extraItems = [] } = {}) {
            const T = Config.TILE_SIZE;
            const toOpts = p => ({
                hue: Number(p?.hue) || 0,
                sat: p?.sat !== undefined ? Number(p.sat) : 100,
                bright: p?.bright !== undefined ? Number(p.bright) : 100,
                contrast: p?.contrast !== undefined ? Number(p.contrast) : 100,
                tintColor: p?.tintColor || '#00e5ff',
                tintAlpha: p?.tintEnabled ? ((p.tintStrength !== undefined ? Number(p.tintStrength) : 60) / 100) : 0
            });

            // 1. Group cells by (source + params) so identical recipes share a single baked sheet
            const cellBuckets = new Map();
            for (const { x, y, source, params } of cellItems) {
                const srcKey = typeof source === 'number' ? `idx:${source}` : `url:${source}`;
                const bucketKey = `${srcKey}|${JSON.stringify(params || {})}`;
                let bucket = cellBuckets.get(bucketKey);
                if (!bucket) {
                    bucket = { source, params: params || {}, coords: [] };
                    cellBuckets.set(bucketKey, bucket);
                }
                bucket.coords.push([x, y]);
            }

            const bakedCells = [];
            for (const bucket of cellBuckets.values()) {
                let srcImg = null;
                if (typeof bucket.source === 'string') {
                    srcImg = await ImageLoader.loadExternalCORS(bucket.source);
                } else if (typeof bucket.source === 'number' && State.packs[bucket.source]) {
                    srcImg = await ImageLoader.loadPackImage(State.packs[bucket.source]);
                }
                if (!srcImg && State.basePack) {
                    srcImg = await ImageLoader.loadPackImage(State.basePack);
                }
                if (!srcImg) continue;

                const params = bucket.params;
                const opts = toOpts(params);
                const box = getBoundingBox(bucket.coords);
                const bw = box.w * T;
                const bh = box.h * T;

                const cropCanvas = document.createElement('canvas');
                cropCanvas.width = bw;
                cropCanvas.height = bh;
                cropCanvas.getContext('2d').drawImage(srcImg, box.minX * T, box.minY * T, bw, bh, 0, 0, bw, bh);

                const isMarsCell = ([cx, cy]) => (cx === 12 || cx === 13) && (cy === 9 || cy === 10);
                const marsCoords = bucket.coords.filter(isMarsCell);
                const hasFullMars = marsCoords.length === 4;
                const stdCoords = hasFullMars ? bucket.coords.filter(c => !isMarsCell(c)) : bucket.coords;

                const outCanvas = document.createElement('canvas');
                outCanvas.width = bw;
                outCanvas.height = bh;
                const outCtx = outCanvas.getContext('2d');

                if (stdCoords.length > 0) {
                    const filtered = document.createElement('canvas');
                    filtered.width = bw;
                    filtered.height = bh;
                    applyColorFilterToCanvas(cropCanvas, filtered.getContext('2d'), bw, bh, opts);
                    if (params.overlayMode && params.overlayMode !== 'none') {
                        applyTileOverlay(filtered.getContext('2d'), bw, bh, {
                            mode: params.overlayMode,
                            color: params.overlayColor || '#ffffff',
                            colors: params.overlayColors || null,
                            alpha: params.overlayAlpha !== undefined ? Number(params.overlayAlpha) : 28,
                            alphas: params.overlayAlphas || null,
                            widths: params.overlayWidths || null,
                            dashes: params.overlayDashes || null,
                            thickness: params.overlayThickness !== undefined ? Number(params.overlayThickness) : 1,
                            outline: Boolean(params.overlayOutline)
                        });
                    }
                    if (params.circleMask) {
                        applyCircleMask(filtered.getContext('2d'), bw, bh, {
                            radius: params.circleRadius !== undefined ? Number(params.circleRadius) : 19,
                            isMarsBall: false
                        });
                    }
                    stdCoords.forEach(([x, y]) => {
                        const lx = (x - box.minX) * T;
                        const ly = (y - box.minY) * T;
                        outCtx.drawImage(filtered, lx, ly, T, T, lx, ly, T, T);
                    });
                }

                if (hasFullMars) {
                    const marsFiltered = document.createElement('canvas');
                    marsFiltered.width = bw;
                    marsFiltered.height = bh;
                    applyColorFilterToCanvas(cropCanvas, marsFiltered.getContext('2d'), bw, bh, opts);
                    if (params.circleMask) {
                        applyCircleMask(marsFiltered.getContext('2d'), bw, bh, {
                            radius: params.circleRadius !== undefined ? Number(params.circleRadius) : 19,
                            isMarsBall: true,
                            marsOrigin: { x: (13 - box.minX) * T, y: (10 - box.minY) * T }
                        });
                    }
                    marsCoords.forEach(([x, y]) => {
                        const lx = (x - box.minX) * T;
                        const ly = (y - box.minY) * T;
                        outCtx.drawImage(marsFiltered, lx, ly, T, T, lx, ly, T, T);
                    });
                }

                const dataUrl = outCanvas.toDataURL('image/png');
                const bakedImg = await ImageLoader.loadExternalCORS(dataUrl);
                if (bakedImg) {
                    if (typeof bakedImg.decode === 'function') {
                        try { await bakedImg.decode(); } catch (_) {}
                    }
                    registerCustomCellImage(dataUrl, bakedImg, box);
                }
                bucket.coords.forEach(([x, y]) => {
                    bakedCells.push({ x, y, dataUrl, source: bucket.source, params });
                });
            }

            // 2. Bake extras (supports Active 1–4 & Cooldown 5 split)
            const bakedExtras = [];
            for (const { file, source, activeParams, cooldownParams } of extraItems) {
                let srcImg = null;
                if (source === null || source === undefined) {
                    srcImg = await ImageLoader.loadExternalCORS(`/images/${file}`);
                } else if (typeof source === 'string') {
                    srcImg = await ImageLoader.loadExternalCORS(source);
                } else if (typeof source === 'number' && State.packs[source]) {
                    srcImg = await ImageLoader.loadExtraImage(State.packs[source], file);
                }
                if (!srcImg && typeof source === 'number') {
                    srcImg = await ImageLoader.loadExternalCORS(`/images/${file}`);
                }
                if (!srcImg) continue;

                const w = srcImg.naturalWidth;
                const h = srcImg.naturalHeight;
                const is5FrameSheet = w === 5 * T && h === T;
                const isSplatsSheet = file === 'splats.png' && h >= 2;
                const actP = activeParams || {};
                const cdP = cooldownParams || actP;

                const renderPass = p => {
                    const fc = document.createElement('canvas');
                    fc.width = w;
                    fc.height = h;
                    applyColorFilterToCanvas(srcImg, fc.getContext('2d'), w, h, toOpts(p));
                    if (p.circleMask && file !== 'splats.png') {
                        applyCircleMask(fc.getContext('2d'), w, h, {
                            radius: p.circleRadius !== undefined ? Number(p.circleRadius) : 19
                        });
                    }
                    return fc;
                };

                const c = document.createElement('canvas');
                c.width = w;
                c.height = h;
                const outCtx = c.getContext('2d');
                if (is5FrameSheet) {
                    outCtx.drawImage(renderPass(actP), 0, 0, 4 * T, T, 0, 0, 4 * T, T);
                    outCtx.drawImage(renderPass(cdP), 4 * T, 0, T, T, 4 * T, 0, T, T);
                } else if (isSplatsSheet) {
                    const halfH = Math.floor(h / 2);
                    outCtx.drawImage(renderPass(actP), 0, 0, w, halfH, 0, 0, w, halfH);
                    outCtx.drawImage(renderPass(cdP), 0, halfH, w, h - halfH, 0, halfH, w, h - halfH);
                } else {
                    outCtx.drawImage(renderPass(actP), 0, 0);
                }

                const dataUrl = c.toDataURL('image/png');
                await ImageLoader.loadExternalCORS(dataUrl);
                bakedExtras.push({ file, dataUrl, source, activeParams: actP, cooldownParams: cdP });
            }

            return { bakedCells, bakedExtras };
        }

        return {
            compositeCanvas,
            registerCustomCellImage,
            setOnCustomImgLoaded,
            setOnCompositeRebuilt,
            rebuildComposite,
            bakeRecoloredAssets,
            applyColorFilterToCanvas,
            applyCircleMask,
            parseOverlayMask,
            applyTileOverlay,
            strokePerimeter,
            getBoundingBox,
            getPreviewScale,
            renderCellsPreview,
            canvasToBlob,
            imageToBlob,
            get bgMode() { return bgMode; },
            setBgMode(mode) { bgMode = mode; try { localStorage.setItem(Config.PREVIEW_BG_KEY, mode); } catch (_) {} },
            drawBackdrop
        };
    })();

    // =========================================================================
    // 8. LIVE ANIMATED MAP MOCKUP & BACKDROP PREVIEW
    // =========================================================================
    const MapPreview = (() => {
        const GRID_W = 13;
        const GRID_H = 17;
        const T = Config.TILE_SIZE;
        const Q = T / 2;

        // TagPro map tile codes:
        // 1 = Solid wall, 1.1 = BL 45°, 1.2 = TL 45°, 1.3 = TR 45°, 1.4 = BR 45°
        // 'r' = red team tile, 'b' = blue team tile, 's' = neutral speed tile, 'f' = standard floor
        const ARENA_MAP = [
            Array.of(1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1),
            [1,  1,  'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r',  1,  1],
            [1, 1.2, 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 'r', 1.3, 1],
            [1, 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 1],
            [1,  1,  'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f',  1,  1],
            [1,  1,   1,  1.2, 'f', 'f', 'f', 'f', 'f', 1.3,  1,   1,  1],
            [1, 'f', 'f', 'f', 'f', 's', 's', 's', 'f', 'f', 'f', 'f', 1],
            [1, 'f', 'f', 'f', 's', 1.4,  1,  1.1, 's', 'f', 'f', 'f', 1],
            [1, 'f', 'f', 'f', 's',  1,   1,   1,  's', 'f', 'f', 'f', 1],
            [1, 'f', 'f', 'f', 's', 1.3,  1,  1.2, 's', 'f', 'f', 'f', 1],
            [1, 'f', 'f', 'f', 'f', 's', 's', 's', 'f', 'f', 'f', 'f', 1],
            [1,  1,   1,  1.1, 'f', 'f', 'f', 'f', 'f', 1.4,  1,   1,  1],
            [1,  1,  'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f',  1,  1],
            [1, 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 'f', 1],
            [1, 1.1, 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 1.4, 1],
            [1,  1,  'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b',  1,  1],
            [1,  1,   1,   1,   1,   1,   1,   1,   1,   1,   1,   1,  1]
        ];

        // Exact 208 wall quadrant [x, y] coordinates from tagpro.tiles (px = x*40, py = y*40)
        const WALL_QUADS = {
            "1.310":[10.5,7.5],"1.410":[11,7.5],"1.110":[11,8],"1.210":[10.5,8],"1.310d":[0.5,3.5],"1.410d":[1,3.5],"1.210d":[0.5,4],
            "1.321":[4.5,9.5],"1.421":[5,9.5],"1.121":[5,10],"1.221":[4.5,10],"1.321d":[1.5,2.5],"1.421d":[2,2.5],"1.221d":[1.5,3],
            "1.332":[6.5,9.5],"1.432":[7,9.5],"1.132":[7,10],"1.232":[6.5,10],"1.332d":[9.5,2.5],"1.432d":[10,2.5],"1.132d":[10,3],
            "1.343":[0.5,7.5],"1.443":[1,7.5],"1.143":[1,8],"1.243":[0.5,8],"1.343d":[10.5,3.5],"1.443d":[11,3.5],"1.143d":[11,4],
            "1.354":[1.5,6.5],"1.454":[2,6.5],"1.154":[2,7],"1.254":[1.5,7],"1.454d":[9,1.5],"1.154d":[9,2],"1.254d":[8.5,2],
            "1.365":[6.5,8.5],"1.465":[7,8.5],"1.165":[7,9],"1.265":[6.5,9],"1.465d":[11,1.5],"1.165d":[11,2],"1.265d":[10.5,2],
            "1.376":[4.5,8.5],"1.476":[5,8.5],"1.176":[5,9],"1.276":[4.5,9],"1.376d":[0.5,1.5],"1.176d":[1,2],"1.276d":[0.5,2],
            "1.307":[9.5,6.5],"1.407":[10,6.5],"1.107":[10,7],"1.207":[9.5,7],"1.307d":[2.5,1.5],"1.107d":[3,2],"1.207d":[2.5,2],
            "1.320":[1.5,7.5],"1.420":[2,7.5],"1.220":[1.5,8],"1.320d":[10.5,0.5],"1.420d":[11,0.5],"1.220d":[10.5,1],
            "1.331":[5.5,6.5],"1.431":[6,6.5],"1.131":[6,7],"1.231":[5.5,7],"1.331d":[5.5,0.5],"1.431d":[6,0.5],
            "1.342":[9.5,7.5],"1.442":[10,7.5],"1.142":[10,8],"1.342d":[0.5,0.5],"1.442d":[1,0.5],"1.142d":[1,1],
            "1.353":[4.5,5.5],"1.453":[5,5.5],"1.153":[5,6],"1.253":[4.5,6],"1.453d":[7,1.5],"1.153d":[7,2],
            "1.464":[4,9.5],"1.164":[4,10],"1.264":[3.5,10],"1.464d":[2,3.5],"1.164d":[2,4],"1.264d":[1.5,4],
            "1.375":[5.5,2.5],"1.475":[6,2.5],"1.175":[6,4],"1.275":[5.5,4],"1.175d":[6,3],"1.275d":[5.5,3],
            "1.306":[7.5,9.5],"1.106":[8,10],"1.206":[7.5,10],"1.306d":[9.5,3.5],"1.106d":[10,4],"1.206d":[9.5,4],
            "1.317":[6.5,5.5],"1.417":[7,5.5],"1.117":[7,6],"1.217":[6.5,6],"1.317d":[4.5,1.5],"1.217d":[4.5,2],
            "1.327":[7.5,8.5],"1.427":[8,8.5],"1.101":[4,5],"1.227":[7.5,9],"1.327d":[8.5,3.5],"1.227d":[8.5,4],
            "1.330":[8.5,7.5],"1.430":[9,7.5],"1.112":[2,0],"1.230":[8.5,8],"1.330d":[3.5,0.5],"1.430d":[4,0.5],
            "1.341":[2.5,7.5],"1.441":[3,7.5],"1.141":[3,8],"1.223":[9.5,0],"1.341d":[7.5,0.5],"1.441d":[8,0.5],
            "1.352":[3.5,8.5],"1.452":[4,8.5],"1.152":[4,9],"1.234":[7.5,5],"1.452d":[3,3.5],"1.152d":[3,4],
            "1.345":[7.5,6.5],"1.463":[10,8.5],"1.163":[10,9],"1.263":[9.5,9],"1.463d":[2,0.5],"1.163d":[2,1],
            "1.356":[6.5,7.5],"1.474":[9,9.5],"1.174":[9,10],"1.274":[8.5,10],"1.174d":[10,5],"1.274d":[9.5,5],
            "1.305":[2.5,9.5],"1.467":[5,7.5],"1.105":[3,10],"1.205":[2.5,10],"1.105d":[2,5],"1.205d":[1.5,5],
            "1.316":[1.5,8.5],"1.470":[4,6.5],"1.116":[2,9],"1.216":[1.5,9],"1.316d":[9.5,0.5],"1.216d":[9.5,1],
            "1.337":[10.5,9.5],"1.437":[11,9.5],"1.102":[0,7],"1.237":[10.5,10],"1.337d":[10.5,4.5],"1.102d":[0,0],
            "1.340":[8.5,10.5],"1.440":[9,10.5],"1.113":[6,8],"1.213":[5.5,8],"1.340d":[3.5,2.5],"1.440d":[8,2.5],
            "1.351":[0.5,9.5],"1.451":[1,9.5],"1.151":[1,10],"1.224":[11.5,7],"1.224d":[11.5,0],"1.451d":[1,4.5],
            "1.335":[11.5,8.5],"1.462":[0,5.5],"1.162":[0,5],"1.235":[11.5,9],"1.462d":[0,4.5],"1.162d":[0,6],
            "1.346":[11.5,7.5],"1.473":[8,6.5],"1.173":[8,7],"1.273":[7.5,7],"1.346d":[2.5,4.5],"1.173d":[9,3],
            "1.357":[5.5,10.5],"1.457":[6,10.5],"1.104":[6,5],"1.204":[5.5,5],"1.104d":[7,5],"1.204d":[4.5,5],
            "1.315":[3.5,6.5],"1.460":[0,7.5],"1.115":[4,7],"1.215":[3.5,7],"1.460d":[9,4.5],"1.215d":[2.5,3],
            "1.326":[11.5,5.5],"1.471":[0,8.5],"1.171":[0,9],"1.226":[11.5,5],"1.326d":[11.5,4.5],"1.226d":[11.5,6],
            "1.347":[9.5,10.5],"1.447":[10,10.5],"1.103":[9,6],"1.203":[8.5,6],"1.347d":[3.5,1.5],"1.103d":[4,1],
            "1.350":[1.5,10.5],"1.450":[2,10.5],"1.114":[3,6],"1.214":[2.5,6],"1.214d":[7.5,1],"1.450d":[8,1.5],
            "1.325":[4.5,7.5],"1.461":[4,3.5],"1.161":[4,4],"1.225":[4.5,8],"1.225d":[8.5,5],"1.461d":[8,4.5],
            "1.336":[7.5,3.5],"1.472":[7,7.5],"1.172":[7,8],"1.236":[7.5,4],"1.336d":[3.5,4.5],"1.172d":[3,5],
            "1.300":[5.5,5.5],"1.400":[6,5.5],"1.100":[6,6],"1.200":[5.5,6],"1.300d":[5.5,8.5],"1.400d":[6,8.5],"1.100d":[6,10],"1.200d":[5.5,10]
        };

        const COMPUTED_WALL_MAP = (() => {
            const cols = GRID_W, rows = GRID_H;
            const grid = [];
            for (let x = 0; x < cols; x++) {
                grid[x] = [];
                for (let y = 0; y < rows; y++) {
                    const v = ARENA_MAP[y][x];
                    grid[x][y] = typeof v === 'number' ? v : 0;
                }
            }
            const e = [], i = [];
            function r(val) {
                const arr = Array.of(3, 0, 4, 2);
                if (val === 1) return Array.of(1, 1, 1, 1);
                if (Math.floor(val) === 1) {
                    for (let k = Number(String(val).slice(-1)) - 1; k > 0; k--) arr.unshift(arr.pop());
                    return arr;
                }
                return Array.of(0, 0, 0, 0);
            }
            for (let x = 0; x < cols; x++) {
                e[x] = []; i[x] = [];
                for (let y = 0; y < rows; y++) { e[x][y] = r(grid[x][y]); i[x][y] = []; }
            }
            function n(x, y, arr) {
                if (i[x]) {
                    if (i[x][y]) i[x][y][0] = arr[0];
                    if (i[x][y - 1]) i[x][y - 1][3] = arr[3];
                }
                if (i[x - 1]) {
                    if (i[x - 1][y]) i[x - 1][y][1] = arr[1];
                    if (i[x - 1][y - 1]) i[x - 1][y - 1][2] = arr[2];
                }
            }
            function s(x, y) {
                const q = Array.of(0, 0, 0, 0);
                if (e[x]) {
                    if (e[x][y]) q[0] = e[x][y][0];
                    if (e[x][y - 1]) q[3] = e[x][y - 1][3];
                }
                if (e[x - 1]) {
                    if (e[x - 1][y]) q[1] = e[x - 1][y][1];
                    if (e[x - 1][y - 1]) q[2] = e[x - 1][y - 1][2];
                }
                let dir = 0;
                const o = [];
                let a = !((q[3] !== 1 && q[3] !== 2 && q[3] !== 3) || (q[0] !== 1 && q[0] !== 2 && q[0] !== 4));
                const l = a;
                function m(flag, step) {
                    if (!flag) { o.push(dir); a = !a; }
                    dir += step;
                }
                if (q[0] + q[1] + q[2] + q[3] === 0) return n(x, y, q);
                if ((q[0] === 1 || q[0] === 2) && (q[1] === 1 || q[1] === 2) && (q[2] === 1 || q[2] === 2) && (q[3] === 1 || q[3] === 2)) {
                    for (let k = 0; k < 4; k++) q[k] = '1.' + (k + 1) + '00' + (q[k] === 2 ? 'd' : '');
                    return n(x, y, q);
                }
                for (let k = 0; k < 4; k++) {
                    const c = q[k];
                    if (c === 0) m(!a, 2);
                    else if (c === 1 || c === 2) m(a, 2);
                    else if (c === 3) { m(!a, 1); m(a, 1); }
                    else if (c === 4) { m(a, 1); m(!a, 1); }
                }
                if (l) o.push(o.shift());
                else if (a) o.push(0);
                for (let k = 0; k < o.length; k += 2) {
                    for (let quad = 0; quad < 4; quad++) {
                        const u = (o[k] + 6 * quad) % 8;
                        const d = (o[k + 1] + 6 * quad) % 8;
                        if ((u < d && (u < 2 || d === 2 || d === 1)) || (u > d && (d > 0 || u < 2))) {
                            q[quad] = '1.' + (quad + 1) + o[k] + o[k + 1] + (q[quad] === 2 ? 'd' : '');
                        }
                    }
                }
                n(x, y, q);
            }
            for (let x = 0; x <= cols; x++) {
                for (let y = 0; y <= rows; y++) s(x, y);
            }
            return i;
        })();

        const TILE_OVERLAYS = [
            // Row 1 (Top Red Base): Blue endzone + Red flag (reg & taken) + Red potatoes
            { x: 3, y: 1, tx: 15, ty: 5 }, { x: 4, y: 1, tx: 15, ty: 5 },
            { x: 6, y: 1, tx: 14, ty: 1 }, { x: 7, y: 1, tx: 14, ty: 2, clutter: true },
            { x: 8, y: 1, tx: 14, ty: 7, clutter: true }, { x: 9, y: 1, tx: 15, ty: 7, clutter: true },
            // Row 2 (Top Red Base): Clutter Bomb + Corner Spike
            { x: 8, y: 2, tx: 12, ty: 1, clutter: true },
            { x: 10, y: 2, tx: 12, ty: 0 },
            // Row 3 (Upper Lane): Functional 3-tile Red Gate + Attached Control Button at (4,3), Corner Spike right
            { x: 1, y: 3, tx: 14, ty: 3 }, { x: 2, y: 3, tx: 14, ty: 3 }, { x: 3, y: 3, tx: 14, ty: 3 },
            { x: 4, y: 3, tx: 13, ty: 6 },
            { x: 10, y: 3, tx: 12, ty: 0, clutter: true }, { x: 11, y: 3, tx: 12, ty: 0 },
            // Row 4 (Upper Peninsula Notch): Corner Active Bomb right
            { x: 10, y: 4, tx: 12, ty: 1 },
            // Row 6 (Above Center Island): Juke Juice & Clutter Potato left, Exit Portal at (8,6), Yellow Flag & Rolling Bomb right
            { x: 1, y: 6, tx: 12, ty: 4 }, { x: 2, y: 6, tx: 14, ty: 6, clutter: true },
            { x: 9, y: 6, tx: 13, ty: 1 }, { x: 11, y: 6, tx: 12, ty: 5 },
            // Row 7 (Center Island Left/Right): Clutter Taken Yellow Flag & Clutter Top Speed right
            { x: 9, y: 7, tx: 13, ty: 2, clutter: true }, { x: 11, y: 7, tx: 12, ty: 7, clutter: true },
            // Row 8 (Center Flank Divider): 2-tile Inactive Gate left, 2-tile Green Gate right (col 8 open for Gravity Well!)
            { x: 2, y: 8, tx: 12, ty: 3 }, { x: 3, y: 8, tx: 12, ty: 3 },
            { x: 9, y: 8, tx: 13, ty: 3 }, { x: 10, y: 8, tx: 13, ty: 3 },
            // Row 9 (Center Island Left/Right): Clutter Spike left
            { x: 1, y: 9, tx: 12, ty: 0, clutter: true },
            // Row 10 (Below Center Island): TagPro left (Neutral Portal at (4,10)), Clutter Potato & Power-Up Cooldown right
            { x: 1, y: 10, tx: 12, ty: 6 },
            { x: 10, y: 10, tx: 15, ty: 6, clutter: true }, { x: 11, y: 10, tx: 12, ty: 8 },
            // Row 12 (Lower Peninsula Notch): Corner Cooldown Bomb + Unused slots
            { x: 2, y: 12, tx: 12, ty: 2 },
            { x: 3, y: 12, tx: 13, ty: 7, clutter: true }, { x: 4, y: 12, tx: 13, ty: 8, clutter: true },
            // Row 13 (Lower Lane): Corner Spike left, Unused slots, Attached Control Button at (8,13) + Functional 3-tile Blue Gate right
            { x: 1, y: 13, tx: 12, ty: 0 }, { x: 2, y: 13, tx: 12, ty: 0, clutter: true },
            { x: 3, y: 13, tx: 14, ty: 9, clutter: true }, { x: 4, y: 13, tx: 15, ty: 9, clutter: true },
            { x: 5, y: 13, tx: 14, ty: 10, clutter: true }, { x: 6, y: 13, tx: 15, ty: 10, clutter: true },
            { x: 8, y: 13, tx: 13, ty: 6 },
            { x: 9, y: 13, tx: 15, ty: 3 }, { x: 10, y: 13, tx: 15, ty: 3 }, { x: 11, y: 13, tx: 15, ty: 3 },
            // Row 14 (Bottom Blue Base): Corner Spike, Clutter Mars Ball & Clutter Bomb
            { x: 2, y: 14, tx: 12, ty: 0 },
            { x: 3, y: 14, tx: 12, ty: 9, clutter: true }, { x: 4, y: 14, tx: 13, ty: 9, clutter: true },
            { x: 3, y: 15, tx: 12, ty: 10, clutter: true }, { x: 4, y: 15, tx: 13, ty: 10, clutter: true },
            { x: 5, y: 14, tx: 12, ty: 1, clutter: true },
            // Row 15 (Bottom Blue Base): Blue potatoes + Blue flags + Red endzone
            { x: 5, y: 15, tx: 14, ty: 8, clutter: true }, { x: 6, y: 15, tx: 15, ty: 8, clutter: true },
            { x: 7, y: 15, tx: 15, ty: 1 }, { x: 8, y: 15, tx: 15, ty: 2, clutter: true },
            { x: 9, y: 15, tx: 14, ty: 5 }, { x: 10, y: 15, tx: 14, ty: 5 }
        ];

        const ANIM_PLACEMENTS = [
            // Active & exit/cooldown boosts & portals (Clean + Cluttered)
            { x: 8, y: 5, file: 'speedpad.png' },
            { x: 4, y: 11, file: 'speedpad.png', cooldown: true },
            { x: 6, y: 4, file: 'speedpadred.png' },
            { x: 6, y: 12, file: 'speedpadblue.png' },
            { x: 4, y: 10, file: 'portal.png' },
            { x: 8, y: 6, file: 'portal.png', cooldown: true },
            { x: 3, y: 2, file: 'portalred.png' },
            { x: 9, y: 14, file: 'portalblue.png' },
            // Team cooldown boosts & portals (frame 4, Cluttered mode only  both overlapped & unobstructed)
            { x: 5, y: 4, file: 'speedpadred.png', cooldown: true, clutter: true },
            { x: 7, y: 4, file: 'speedpadred.png', cooldown: true, clutter: true },
            { x: 7, y: 12, file: 'speedpadblue.png', cooldown: true, clutter: true },
            { x: 5, y: 12, file: 'speedpadblue.png', cooldown: true, clutter: true },
            { x: 4, y: 2, file: 'portalred.png', cooldown: true, clutter: true },
            { x: 10, y: 14, file: 'portalblue.png', cooldown: true, clutter: true }
        ];

        const canvas = document.createElement('canvas');
        canvas.width = GRID_W * T;
        canvas.height = GRID_H * T;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;

        const staticCanvas = document.createElement('canvas');
        staticCanvas.width = GRID_W * T;
        staticCanvas.height = GRID_H * T;
        const staticCtx = staticCanvas.getContext('2d');
        staticCtx.imageSmoothingEnabled = false;

        let animFrame = 0;
        let elapsedMs = 0;
        let lastTickTime = null;
        let lastStepElapsed = 0;
        let rafId = null;
        let isAnimating = true;
        let isCluttered = false;
        let staticDirty = true;
        let hoveredTile = null; // { gx, gy, px, py, w, h, isSingle }
        let externalHighlight = null; // { cellKeys: Set<'tx,ty'>, files: Set<string>, isSingle: boolean }

        const DEFAULT_BALLS = [
            { id: 'clean_red', tx: 14, ty: 0, x: 4.35 * T, y: 3.75 * T, clutter: false },
            { id: 'clean_blue', tx: 15, ty: 0, x: 7.45 * T, y: 11.65 * T, clutter: false },
            { id: 'clutter_red', tx: 14, ty: 0, x: 2.65 * T, y: 7.35 * T, clutter: true },
            { id: 'clutter_blue', tx: 15, ty: 0, x: 8.85 * T, y: 9.45 * T, clutter: true }
        ];
        const balls = DEFAULT_BALLS.map(b => ({ ...b }));
        let activeDragBall = null; // { ball, offsetX, offsetY }

        function isBallMoved() {
            return ballWakes.some((w, idx) => w.mode !== (idx === 2 ? 'preset' : 'none'))
            || balls.some((b, i) => Math.abs(b.x - DEFAULT_BALLS[i].x) > 0.5 || Math.abs(b.y - DEFAULT_BALLS[i].y) > 0.5);
        }

        const SPEED_THRESHOLD = 140; // px/s threshold to emit TagPro speed trail
        const MAX_TRAIL_SPEED = 240; // px/s max ball speed clamp (prevents unnatural laser streaks on fast mouse flicks)

        const hash01 = (seedA, seedB) => {
            const x = Math.sin(seedA * 127.1 + seedB * 311.7) * 43758.5453123;
            return x - Math.floor(x);
        };

        const ballWakes = DEFAULT_BALLS.map((b, idx) => ({
            mode: idx === 2 ? 'preset' : 'none',
            dirX: -0.58,
            dirY: 0.81,
            speed: idx === 2 ? 105 : 0,
            count: idx === 2 ? 52 : 0,
            liveVx: 0,
            liveVy: 0,
            prevX: b.x,
            prevY: b.y,
            spawnAccum: 0,
            particles: []
        }));

        function resetSpeedWake() {
            ballWakes.forEach((w, idx) => {
                w.mode = idx === 2 ? 'preset' : 'none';
                w.dirX = -0.58;
                w.dirY = 0.81;
                w.speed = idx === 2 ? 105 : 0;
                w.count = idx === 2 ? 52 : 0;
                w.liveVx = 0;
                w.liveVy = 0;
                w.prevX = DEFAULT_BALLS[idx].x;
                w.prevY = DEFAULT_BALLS[idx].y;
                w.spawnAccum = 0;
                w.particles.length = 0;
            });
        }

        function resetBalls() {
            balls.forEach((b, i) => { b.x = DEFAULT_BALLS[i].x; b.y = DEFAULT_BALLS[i].y; });
            resetSpeedWake();
            if (!isAnimating) render(false);
        }

        function seedLiveParticlesFromCyclic(ballIdx) {
            const w = ballWakes[ballIdx];
            w.particles.length = 0;
            if (w.mode !== 'preset' && w.mode !== 'locked') return;

            const nowSec = elapsedMs / 1000;
            const cx = balls[ballIdx].x + 20;
            const cy = balls[ballIdx].y + 20;
            const vx = w.dirX;
            const vy = w.dirY;
            const wakeSpeed = Math.min(MAX_TRAIL_SPEED, w.speed);
            const count = w.mode === 'preset' ? 52 : w.count;

            for (let i = 0; i < count; i++) {
                const life = 0.1 + hash01(i, 3.7) * 0.65;
                const raw = nowSec / life + i * 0.381966;
                const cycle = Math.floor(raw);
                const age = raw - cycle;
                const spawnAng = hash01(i, cycle + 4.1) * Math.PI * 2;
                const spawnRad = Math.sqrt(hash01(i, cycle + 5.9)) * 10;
                const moveAng = hash01(i, cycle + 7.3) * Math.PI * 2;
                const wakeDist = age * life * wakeSpeed;

                w.particles.push({
                    x: cx + Math.cos(spawnAng) * spawnRad - vx * wakeDist + Math.cos(moveAng) * 20 * life * age,
                    y: cy + Math.sin(spawnAng) * spawnRad - vy * wakeDist + Math.sin(moveAng) * 20 * life * age,
                    vx: Math.cos(moveAng) * 20,
                    vy: Math.sin(moveAng) * 20,
                    rot: moveAng + (50 * Math.PI / 180) * life * age,
                    ageSec: age * life,
                    life,
                    isFire: i % 2 !== 0
                });
            }
        }

        function stepLiveSpeedWake(dtSec) {
            if (!activeDragBall || dtSec <= 0) return;
            const ballIdx = balls.indexOf(activeDragBall.ball);
            if (ballIdx < 0) return;
            const w = ballWakes[ballIdx];
            if (w.mode !== 'live') return;

            const b = balls[ballIdx];
            const instVx = (b.x - w.prevX) / dtSec;
            const instVy = (b.y - w.prevY) / dtSec;
            w.prevX = b.x;
            w.prevY = b.y;

            const blend = 1 - Math.exp(-dtSec * 20);
            w.liveVx += (instVx - w.liveVx) * blend;
            w.liveVy += (instVy - w.liveVy) * blend;

            const curSpeed = Math.hypot(w.liveVx, w.liveVy);
            if (curSpeed >= SPEED_THRESHOLD && w.particles.length < 150) {
                const spawnInterval = 0.0025; // Dense TagPro emitter rate (~150 particles across 0.42s avg lifetime)
                w.spawnAccum = Math.min(w.spawnAccum + dtSec, 0.05);
                while (w.spawnAccum >= spawnInterval && w.particles.length < 150) {
                    w.spawnAccum -= spawnInterval;
                    const spawnAng = Math.random() * Math.PI * 2;
                    const spawnRad = Math.sqrt(Math.random()) * 10;
                    const moveAng = Math.random() * Math.PI * 2;
                    w.particles.push({
                        x: b.x + 20 + Math.cos(spawnAng) * spawnRad,
                        y: b.y + 20 + Math.sin(spawnAng) * spawnRad,
                        vx: Math.cos(moveAng) * 20,
                        vy: Math.sin(moveAng) * 20,
                        rot: moveAng,
                        ageSec: 0,
                        life: 0.1 + Math.random() * 0.65,
                        isFire: Math.random() < 0.5
                    });
                }
            } else {
                w.spawnAccum = 0;
            }

            for (let i = w.particles.length - 1; i >= 0; i--) {
                const p = w.particles[i];
                p.ageSec += dtSec;
                if (p.ageSec >= p.life) {
                    w.particles.splice(i, 1);
                    continue;
                }
                p.x += p.vx * dtSec;
                p.y += p.vy * dtSec;
                p.rot += (50 * Math.PI / 180) * dtSec;
            }
        }

        function closestPointOnSegment(px, py, ax, ay, bx, by) {
            const abx = bx - ax, aby = by - ay;
            const lenSq = abx * abx + aby * aby;
            const t = lenSq > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
            return { x: ax + t * abx, y: ay + t * aby };
        }

        function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
            const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
            const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
            const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
            const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
            const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
            return !(hasNeg && hasPos);
        }

        function resolveWallCollisions(px, py) {
            const R = 19; // TagPro ball radius
            let cx = Math.min((GRID_W - 1) * T - R, Math.max(T + R, px + 20));
            let cy = Math.min((GRID_H - 1) * T - R, Math.max(T + R, py + 20));

            for (let pass = 0; pass < 4; pass++) {
                const minGx = Math.max(0, Math.floor((cx - R) / T));
                const maxGx = Math.min(GRID_W - 1, Math.floor((cx + R) / T));
                const minGy = Math.max(0, Math.floor((cy - R) / T));
                const maxGy = Math.min(GRID_H - 1, Math.floor((cy + R) / T));

                for (let gy = minGy; gy <= maxGy; gy++) {
                    for (let gx = minGx; gx <= maxGx; gx++) {
                        const ch = ARENA_MAP[gy][gx];
                        if (typeof ch !== 'number') continue;
                        const l = gx * T, t = gy * T, r = l + T, b = t + T;

                        if (ch === 1) {
                            const nearX = Math.max(l, Math.min(cx, r));
                            const nearY = Math.max(t, Math.min(cy, b));
                            const dx = cx - nearX, dy = cy - nearY;
                            const dist = Math.hypot(dx, dy);
                            if (dist < R && dist > 0.0001) {
                                cx += (dx / dist) * (R - dist);
                                cy += (dy / dist) * (R - dist);
                            }
                        } else {
                            // Exact right-triangle vertices for 1.1 (BL), 1.2 (TL), 1.3 (TR), 1.4 (BR)
                            let v0, v1, v2;
                            if (ch === 1.1) { v0 = [l, t]; v1 = [r, b]; v2 = [l, b]; }
                            else if (ch === 1.2) { v0 = [l, t]; v1 = [r, t]; v2 = [l, b]; }
                            else if (ch === 1.3) { v0 = [l, t]; v1 = [r, t]; v2 = [r, b]; }
                            else { v0 = [r, t]; v1 = [r, b]; v2 = [l, b]; } // 1.4

                            const edges = [[v0, v1], [v1, v2], [v2, v0]];
                            let bestPt = null, bestDistSq = Infinity;
                            for (const [a, e] of edges) {
                                const pt = closestPointOnSegment(cx, cy, a[0], a[1], e[0], e[1]);
                                const dSq = (cx - pt.x) ** 2 + (cy - pt.y) ** 2;
                                if (dSq < bestDistSq) { bestDistSq = dSq; bestPt = pt; }
                            }

                            const dx = cx - bestPt.x, dy = cy - bestPt.y;
                            const dist = Math.sqrt(bestDistSq);
                            const inside = pointInTriangle(cx, cy, v0[0], v0[1], v1[0], v1[1], v2[0], v2[1]);
                            if (inside) {
                                const len = dist || 1;
                                cx += (-dx / len) * (R + dist);
                                cy += (-dy / len) * (R + dist);
                            } else if (dist < R && dist > 0.0001) {
                                cx += (dx / dist) * (R - dist);
                                cy += (dy / dist) * (R - dist);
                            }
                        }
                    }
                }
                cx = Math.min((GRID_W - 1) * T - R, Math.max(T + R, cx));
                cy = Math.min((GRID_H - 1) * T - R, Math.max(T + R, cy));
            }

            return { x: cx - 20, y: cy - 20 };
        }
        const extraImgCache = {};
        const fallbackImgCache = {};

        function drawTagProWall(targetCtx, gx, gy) {
            const quads = COMPUTED_WALL_MAP[gx]?.[gy];
            if (!quads) return;
            const offsets = Array.of(Array.of(0, 0), Array.of(Q, 0), Array.of(Q, Q), Array.of(0, Q));
            for (let k = 0; k < 4; k++) {
                const coords = WALL_QUADS[quads[k]];
                if (!coords) continue;
                targetCtx.drawImage(
                    CanvasEngine.compositeCanvas,
                    coords[0] * T, coords[1] * T, Q, Q,
                    gx * T + offsets[k][0], gy * T + offsets[k][1], Q, Q
                );
            }
        }

        function rebuildStaticLayer() {
            staticCtx.clearRect(0, 0, staticCanvas.width, staticCanvas.height);

            // Base Floor, Team Tiles, Speed Tiles & Walls
            for (let gy = 0; gy < GRID_H; gy++) {
                for (let gx = 0; gx < GRID_W; gx++) {
                    const ch = ARENA_MAP[gy][gx];
                    if (typeof ch === 'number') {
                        if (ch === 1) {
                            staticCtx.fillStyle = '#000000';
                            staticCtx.fillRect(gx * T, gy * T, T, T);
                        } else {
                            let underSx = 13, underSy = 4;
                            if (gy === 2) { underSx = 14; underSy = 4; }
                            else if (gy === 14) { underSx = 15; underSy = 4; }
                            else if (gy >= 7 && gy <= 9) { underSx = 13; underSy = 5; }
                            staticCtx.drawImage(CanvasEngine.compositeCanvas, underSx * T, underSy * T, T, T, gx * T, gy * T, T, T);
                        }
                        drawTagProWall(staticCtx, gx, gy);
                    } else {
                        let sx = 13, sy = 4;
                        if (ch === 'r') { sx = 14; sy = 4; }
                        else if (ch === 'b') { sx = 15; sy = 4; }
                        else if (ch === 's') { sx = 13; sy = 5; }
                        staticCtx.drawImage(CanvasEngine.compositeCanvas, sx * T, sy * T, T, T, gx * T, gy * T, T, T);
                    }
                }
            }

            // Endzones (sit on floor beneath splats)
            for (const item of TILE_OVERLAYS) {
                if (item.ty === 5 && (item.tx === 14 || item.tx === 15)) {
                    staticCtx.drawImage(CanvasEngine.compositeCanvas, item.tx * T, item.ty * T, T, T, item.x * T, item.y * T, T, T);
                }
            }

            staticDirty = false;
        }

        async function refreshExtras() {
            await Promise.all(Config.ALL_EXTRA_ITEMS.map(async it => {
                const res = await ImageLoader.resolveExtraAssignment(it.file);
                extraImgCache[it.file] = res.img || null;
                if (!res.img && !fallbackImgCache[it.file]) {
                    fallbackImgCache[it.file] = await ImageLoader.loadExternalCORS('/images/' + it.file);
                }
            }));
            staticDirty = true;
        }

        function getExtraImg(file) {
            return State.liveExtraCanvases[file] || extraImgCache[file] || fallbackImgCache[file] || null;
        }

        const tintedCache = new Map();
        const lerpColorCache = new Map();

        function lerpHex(c1, c2, t) {
            const q = Math.round(Math.min(1, Math.max(0, t)) * 16) / 16;
            const r1 = parseInt(c1.slice(1, 3), 16), g1 = parseInt(c1.slice(3, 5), 16), b1 = parseInt(c1.slice(5, 7), 16);
            const r2 = parseInt(c2.slice(1, 3), 16), g2 = parseInt(c2.slice(3, 5), 16), b2 = parseInt(c2.slice(5, 7), 16);
            return `rgb(${Math.round(r1 + (r2 - r1) * q)},${Math.round(g1 + (g2 - g1) * q)},${Math.round(b1 + (b2 - b1) * q)})`;
        }

        function lerpHexFast(c1, c2, t) {
            const step = Math.round(Math.min(1, Math.max(0, t)) * 16);
            const key = `${c1}|${c2}|${step}`;
            let res = lerpColorCache.get(key);
            if (!res) {
                res = lerpHex(c1, c2, step / 16);
                lerpColorCache.set(key, res);
            }
            return res;
        }

        function getTintedSprite(tex, typeKey, hexColor) {
            const cacheKey = `${typeKey}:${hexColor}`;
            let cached = tintedCache.get(cacheKey);
            if (!cached) {
                cached = document.createElement('canvas');
                cached.width = tex.width;
                cached.height = tex.height;
                const tCtx = cached.getContext('2d');
                tCtx.drawImage(tex, 0, 0);
                tCtx.globalCompositeOperation = 'source-in';
                tCtx.fillStyle = hexColor;
                tCtx.fillRect(0, 0, cached.width, cached.height);
                if (tintedCache.size > 256) tintedCache.clear();
                tintedCache.set(cacheKey, cached);
            }
            return cached;
        }

        function drawTintedSprite(tex, hexColor, x, y, scale, rotRad, alpha) {
            if (!tex?.width || !tex?.height || alpha <= 0.01 || scale <= 0.005) return;
            const w = tex.width * scale;
            const h = tex.height * scale;
            const halfSpan = (w > h ? w : h) * 0.75;
            if (x + halfSpan < 0 || x - halfSpan > canvas.width || y + halfSpan < 0 || y - halfSpan > canvas.height) return;

            const typeKey = tex === MapPreview._particleSprites?.fire ? 'f' : 'p';
            const sprite = getTintedSprite(tex, typeKey, hexColor);
            ctx.globalAlpha = alpha >= 1 ? 1 : alpha;
            ctx.translate(x, y);
            if (rotRad) ctx.rotate(rotRad);
            ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
            if (rotRad) ctx.rotate(-rotRad);
            ctx.translate(-x, -y);
            ctx.globalAlpha = 1;
        }

        function render(forceStatic = false) {
            if (forceStatic || staticDirty) rebuildStaticLayer();

            ctx.clearRect(0, 0, canvas.width, canvas.height);

            // Layer 1: Cached Floor, Endzones & Walls
            ctx.drawImage(staticCanvas, 0, 0);

            // Layer 2: Portals & Boosts (flush on the floor beneath splats, objects & balls)
            const frameIdx = animFrame % 4;
            for (const ap of ANIM_PLACEMENTS) {
                if (ap.clutter && !isCluttered) continue;
                const img = getExtraImg(ap.file);
                if (!img) continue;
                const sx = ap.cooldown ? 4 * T : frameIdx * T;
                ctx.drawImage(img, sx, 0, T, T, ap.x * T, ap.y * T, T, T);
            }

            // Layer 3: Splats (overlap floor, endzones, portals & boosts; sit beneath objects & balls)
            const splatsImg = getExtraImg('splats.png');
            if (splatsImg) {
                ctx.drawImage(splatsImg, 0, 0, 120, 120, 2.2 * T, 1 * T, 60, 60);
                ctx.drawImage(splatsImg, 0, 120, 120, 120, 9 * T + 6, 14 * T + 6, 60, 60);
            }

            // Layer 4: Map Objects (gates, flags, bombs, spikes, power-ups, buttons, Mars Ball, Gravity Well center tile)
            for (const item of TILE_OVERLAYS) {
                if (item.clutter && !isCluttered) continue;
                if (item.ty === 5 && (item.tx === 14 || item.tx === 15)) continue;
                ctx.drawImage(CanvasEngine.compositeCanvas, item.tx * T, item.ty * T, T, T, item.x * T, item.y * T, T, T);
            }

            if (isCluttered) {
                ctx.drawImage(CanvasEngine.compositeCanvas, 13 * T, 0 * T, T, T, 8 * T, 8 * T, T, T);
            }

            if (!MapPreview._particleSprites) {
                const pImg = new Image();
                pImg.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACwAAAAsCAYAAAAehFoBAAAFlklEQVR4AbTWC3MbRRAEYNt5QN5AFfz/3wdVQEhIICE480nX59FqT5JTSeo689iZ7tbWWfbN1Vf4d3t7e1N4XHhSeFF4tUCu96jqr6L1RSQl/qDA4NOKL+szv1rwQ8UO/dQ+xMuat2P3Qc3e+7mX4RJzU89KhcnVSNU9ZzLQl4vQc+af4az9i5+LDRfx98X6vNBFt3LmOrbm9J8v3EV9/jlruMi8n4y+KLqOU7ccswzNcru4Er3rjJ99TU4aLrOPB5NEYMtI+iIwm5g8tTheBNM0S3b+bBous9/VCnMwEuuBG2IEGBBncAbORLubWLRL/viZGq4Fn5LJp7WyRUyYATiVz870Rl56ejQ3b/rIcJn1Hj0po4AEASK5OGJ2ywyBDwPJxRlPerTktH1/81JW7p4jw3Vk2CLIEcgZlYsBAzGUXB30Xs+z3yMN/DTlIC9Ld8+B4bpdX12GgiwhkneBnseMCDEsphbx9D25Hm6RrlzcYfG0Ol4N18Gj6u6GhogAECYSChjpxpKnn1qE7ImdEzcceVi8la2rq9VwVX7QDE+X6lyfgN90IsGOGExkLrk47qjDhZv2iPR5KwuL4foEXm5NX2XiuJgaAREgGMMMjQZ7L3nm7eIAnOEfIy87T4vH9YYZ9kpAhgyOBGoChIBwTIgxxnyg5yywYxdw4RxBG3jhCXhcDT+s+wZNh3LDWRoJCREEBphh8JfigZ8rghx+rNqMWTuAY+SlB7T5AJ74gQPD/cChYREBIOkCBAnDT2UIzFxXnkeu5wzMgt3OhR/M0oXuJ/mVP2z84KXBYPJEy/oIAWnECLs9MSa3opnMZh8f4KRBK7rqg7ze45sts4aDLCHTiwCR3NaWybHPtB0cgANnuOUQzTF/yLAmzIZmPeRAkPho6lxtZzQancRNPzG8NWgRZudMwzmD47kdGHnVMNPS34FhMCTCLNeD8dwP1WjoXG0HD8w405uea54T+Jbntwt5onKWrz2G/6+pTwURdvlSJxdhPF+Jav7Sxw6eEeEf+6l35wz/V0oKEXquht5L/rH2oMK9HjuwxRv+6XkMTw/LxmyZGPxb538X7vvY+VBLNPGIXUcNvbfmDK9FkfTcEqQXckYJAvF3tXfpY9YODsBBI9zRSnR2kN9cX197Rw6apd4HQ0YAiLyvGWDgj8rFCicfM5m1C/gAJ81oyeHAF69umMp4qM4yQkBKJGDAbYm/FwmY8UNV5e5xGXrOwDzYCY+IH8xG+8Bssemvf/wowFCMWg4J0g6ChOFNkcGfFX9d8FtFSO1mzbytvh3A0Tnl9IA2H8ATb7Aa1nQIhi0BkhGECAIDjASvyxDjPcr7nNwu4Br51bSBF56Ax73hejcUDjNkaQYChIDwzCiDo2k1ZN4uDsA509JbPS0e94brVjwODW0R6EdIjHjiX0XCVEc3P+6oGRZx0x6RPm9Ff3VnuD6Bax8X1JYgxGJMijHFaPJEPUgt2glwdW45zQMs3g4Nq+rgn4p9OASdOGI99ttlajSZuu8k79y0oyl/v3gqW/snX2v7av+/QUsg74QREfVjLobEjtm5nl0cgZqeSFMO8r2r5f8jw/WJ/AAaBAQWQ9yjW1WLMcmMPFEOqcXsiCNo0aTtdnlZrO7DkWHtMu0lt4gAqVwM1MSZgVmeXmKf08MRPjE1zbeLB3YOMDVsohZ8xSGawa3qi4wAE2JH7yUXsyseYdFm4wibhk3WYm66k7oJojE2y3vPXK+Ti7gOuBdN8lOcNGyjCD4VQiy6VSIiM0BchORioA/qxHDgfEOjcPTO8tBx1nCGi8xXHpGIRlgEfUguBvrQa7kes7gjdTJebBhLmf5Y8NtpvF3CDEDyMeZs7eMq+IWF/iLcy3AYS8Rr8qHiu0LMxwhjQe+9NluwY9efnqG8OH4GAAD//zoY9yIAAAAGSURBVAMA369PwYHzeRAAAAAASUVORK5CYII=';

                const fImg = new Image();
                fImg.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQIAAAAzCAYAAAB8HgbsAAAGlklEQVR4AeydgVXUMBzG1QXUCcQJ1AnUCdQJlAmACYAJgAnACcAJkAmECYAJgAnq93uP8o7jer2WNE2Tj5e89npt8s9X8kvyT3p99cJ/VsAKFK+AQVD8v4AFCKVAVVXvqqr6XHWPH0LZ0Dcdg6Cvcr6uaAVU2T8obigeK14qVhLkSvFvj3jO9ffxVFvinrbfFAHLO6U5aDAIBpXXieeigCokrf1PbQ8Vb1Suc8V9xe+Ka4qhwhclRNzU9kQRsFwpT2ADeDpDQWm0BoOgVSKfUKoCqnyvFWmVT6UBrf2Rtr8U3yjGDsAG8ACFG9kFkADT6xCGGAQhVHQaWSmgSkbrv6FCUflplWmh9TGZAIgAEmC6lb0MJegt9IaCQZDMvbUhYyugCkUP4FB2AABaXyqcPiYfABX2AgV6Ct+6WmwQdFXM52epgCDwWQVj3E9Lq91phAVWYv+JyoNP4eeC7xceMggWyuKDpSigCsMw4FjlxSnHOFy7WQTKcqTyrQQEgyCLe+5C9FFAlWRb19ELwPOv3SzDLBAa1ysYBFneexdqmQICAL0AZgJ2dN5U/AAy9VkBILBegfUJT5yKBsGztPXFU1NAEGA2gF4ADrakzR/IONYnMAX5qHdgEAyktpNNSwEBoO4F4F0vpRfQdBMoP72DB2eiQdAklY9no4AgwIwAzsBSewFN9xJnItOlLwyCJol8PAsFBIE9FQQIMEbWrsOMAgyR1qTRtkEwo4p381FA/9z1UIAxcXIFi2AQi6JYFYlDlJ7Qx5dP/z7p0FfFXYMgwh1xFnEVEAQYCtDaUQHiZj5ubvR8AN+aKvd7xR+Ku4pnihfLTDMIlqnj7yangCDA2gAqBA6xydnf02BafSo/rfuBKv1113QMgq6K+fwkFRAAeE6AFYJUiiRtDGwUPZ5NVXoCrX7nyj9rj0Ewq4b3J6mAIMCcOL2AJFYIDizirdL/pdrP+P5A+0GCQRBERicylgKCAP4AIPBxLBsi5ksvAKff79B5GgShFXV60RQQBFglCARy9wfQC2AYQC/gWUOApptjEDQp4+PJKiAA4A9gIQyrBJO1M5Bh9AK+aCgQbBiwyC6DYJEqPpasAoJA7Q/gufvodkbO8EgAoBewdOovhE0GQQgVnUYUBQQB1sYzFCjBH4BDcD2KsMrEIJAIDukrIAgwNchv9JXgD2AoENwhuOwuGwTL1PF3oysgAPD+gH8ypISpQfwBzAqcqbxRg0EQVW5n1kUBQaBeJRhlKNDFtgHOZchDT2CQWYE2ew2CNoX8fXQFBAB6ASX9ghBDnu9yDN5FF/s+Q4PgXghv0lBAEOCxYbrIpTwwtC8ArCuOBgHuvEGACo6jKyAA8NaeSxnC03PaFBF2BICtFEpqEKRwFwq1QZWfhUG8oYd3CdI9HuzHQxKUmOnB3VTsMghSuRMF2SEA4ANgCMDSWVYH5j4lOH938QdEnR6cN2D+s0Ewr4g/D6JAXfm1pfuPD6CkIUCtKeADAn/qA6lsDYJU7kRmdqjC0+3f1vZYsVLx6spfUvdfxX4IQIDpweQggIUGASo4BldATjC84Pxu3uALgYIbHz5BIMhCocGfGehrukHQVzlf16qAYMA4GBDQGraen+kJQICewCgLhVbV1CBYVSmf10sBwYCucKkwYCYECNA76qVfrIsMglhKF5yPYMDaeRYI0TqWogRrBEZfKLSq2AbBqkr5vGcpIBgwPgYGtJIrpzXBExkGJbVGYBUNDYJVVPI5QRQQDO4UecY+118axjnKUADfSBDNYiViEMRS2vk8KCAYsKKOJwpzGipQlqRnBh5uwIIdg2CBKD40vAKCwYXiJ+XEwiK609qdbKh/Uix5p2CTwgZBkzI+PrgCZCAY8KOc9A54Tx+HphQBGCsFGe5Mye4nthoETyTxgdgKCAbXij+UL85EfqBDu8kH7OQ1Y0yPJm9sm4EGQZtC/j6aAoIBL+v8qgxTBgK+AGYFeM/gZIcC0vhRMAgeyeEPKSgwAwSeSmSGgS742KZhQ/2SkcnNCrSJZxC0KeTveykQ4iIBgelGZhh4UAkg0BqHSLpLGgCAtQ8MA/BndLl2MucaBJO5VeUaWgNBW2YZGDbwGwZU0CFFIX3yYUpwMisE+wpiEPRVzteNooBggB9hS9u3MqCGAgt59DFIoPVnJuCt8iCfpB8WClJiJWIQSASHaSqgilpD4b1KwPCB16AxhMCjT4uuw0sD5zBtyTW0/EryJa1/FjMBS0s+9+V/AAAA///p1Es7AAAABklEQVQDAKhfGkHoq7jUAAAAAElFTkSuQmCC';

                MapPreview._particleSprites = { particle: pImg, fire: fImg };
            }

            const { particle: pTex, fire: fTex } = MapPreview._particleSprites;

            // Layer 5: Balls & Power-Up Effects
            const nowMs = elapsedMs;
            const nowSec = nowMs / 1000;

            const drawBallSpeedWake = ballIdx => {
                const w = ballWakes.at(ballIdx);
                if (!w || w.mode === 'none') return;
                const cx = balls.at(ballIdx).x + 20;
                const cy = balls.at(ballIdx).y + 20;

                if (w.mode === 'live') {
                    for (const p of w.particles) {
                        const age = p.ageSec / p.life;
                        const scale = 0.01 + (0.2 - 0.01) * age;
                        drawTintedSprite(
                            p.isFire ? fTex : pTex,
                            lerpHexFast('#fff191', '#ff622c', age),
                            p.x, p.y, scale, p.rot,
                            0.85 * (1 - age)
                        );
                    }
                } else if (w.mode === 'preset' || w.mode === 'locked') {
                    const vx = w.dirX;
                    const vy = w.dirY;
                    const wakeSpeed = Math.min(MAX_TRAIL_SPEED, w.speed);
                    const count = w.mode === 'preset' ? 52 : w.count;
                    for (let i = 0; i < count; i++) {
                        const life = 0.1 + hash01(i, 3.7) * 0.65;
                        const raw = nowSec / life + i * 0.381966;
                        const cycle = Math.floor(raw);
                        const age = raw - cycle;
                        const spawnAng = hash01(i, cycle + 4.1) * Math.PI * 2;
                        const spawnRad = Math.sqrt(hash01(i, cycle + 5.9)) * 10;
                        const moveAng = hash01(i, cycle + 7.3) * Math.PI * 2;
                        const wakeDist = age * life * wakeSpeed;
                        const px = cx + Math.cos(spawnAng) * spawnRad - vx * wakeDist + Math.cos(moveAng) * 20 * life * age;
                        const py = cy + Math.sin(spawnAng) * spawnRad - vy * wakeDist + Math.sin(moveAng) * 20 * life * age;
                        const rot = moveAng + (50 * Math.PI / 180) * life * age;
                        const scale = 0.01 + (0.2 - 0.01) * age;
                        drawTintedSprite(
                            i % 2 === 0 ? pTex : fTex,
                            lerpHexFast('#fff191', '#ff622c', age),
                            px, py, scale, rot,
                            0.85 * (1 - age)
                        );
                    }
                }
            };

            const drawMotionTrail = (x, y, vx, vy) => {
                const cx = x + T / 2, cy = y + T / 2;
                for (let i = 1; i <= 4; i++) {
                    const t = i / 4;
                    ctx.fillStyle = `rgba(255, 255, 255, ${(0.18 * (1 - t * 0.8)).toFixed(2)})`;
                    ctx.beginPath();
                    ctx.arc(cx - vx * i * 7, cy - vy * i * 7, Math.max(1, 4.5 - t * 2.5), 0, Math.PI * 2);
                    ctx.fill();
                }
            };

            // Clean + Cluttered Red & Blue balls
            drawBallSpeedWake(0);
            drawMotionTrail(balls.at(0).x, balls.at(0).y, 0.75, 0.65);
            ctx.drawImage(CanvasEngine.compositeCanvas, 14 * T, 0 * T, T, T, balls.at(0).x, balls.at(0).y, T, T);

            drawBallSpeedWake(1);
            drawMotionTrail(balls.at(1).x, balls.at(1).y, 0.8, -0.45);
            ctx.drawImage(CanvasEngine.compositeCanvas, 15 * T, 0 * T, T, T, balls.at(1).x, balls.at(1).y, T, T);

            if (isCluttered) {
                // Red Ball with TagPro + Juke Juice + Speed Trail
                const tpBallX = balls.at(2).x, tpBallY = balls.at(2).y;
                const tpCx = tpBallX + 20, tpCy = tpBallY + 20;

                for (let i = 0; i < 32; i++) {
                    const life = 0.1 + hash01(i, 1.1) * 0.8;
                    const raw = nowSec / life + i * 0.6180339;
                    const cycle = Math.floor(raw);
                    const age = raw - cycle;
                    const ang = hash01(i, cycle + 2.3) * Math.PI * 2;
                    const dist = 30 * life * age;
                    drawTintedSprite(
                        fTex,
                        lerpHexFast('#83FF7A', '#00BB00', age),
                        tpCx + Math.cos(ang) * dist,
                        tpCy + Math.sin(ang) * dist,
                        0.25 * age,
                        ang,
                        0.75 * (1 - age)
                    );
                }

                // Draw Red Ball
                ctx.drawImage(CanvasEngine.compositeCanvas, 14 * T, 0 * T, T, T, tpBallX, tpBallY, T, T);

                // Draw TagPro Ring
                ctx.save();
                ctx.fillStyle = 'rgba(0, 255, 0, 0.25)';
                ctx.strokeStyle = 'rgba(0, 255, 0, 1)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(tpCx, tpCy, 20, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();

                // Draw Juke Juice Badge
                ctx.drawImage(CanvasEngine.compositeCanvas, 12 * T, 4 * T, T, T, tpBallX, tpBallY + 23, 17, 17);

                // Draw Speed Trail
                drawBallSpeedWake(2);

                // Blue Ball with Rolling Bomb Effects
                const rbBallX = balls.at(3).x, rbBallY = balls.at(3).y;
                const rbCx = rbBallX + 20, rbCy = rbBallY + 20;
                drawBallSpeedWake(3);
                drawMotionTrail(rbBallX, rbBallY, -0.45, -0.75);
                ctx.drawImage(CanvasEngine.compositeCanvas, 15 * T, 0 * T, T, T, rbBallX, rbBallY, T, T);

                const rbAlpha = Math.abs(0.75 * Math.sin(nowMs / 150));
                ctx.save();
                ctx.fillStyle = `rgba(255, 255, 0, ${rbAlpha.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(rbCx, rbCy, 19, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();

                // Draw Rolling Bomb Effects
                for (let i = 0; i < 10; i++) {
                    const life = 0.5 + hash01(i, 8.2) * 1.5;
                    const raw = nowSec / life + i * 0.6180339;
                    const cycle = Math.floor(raw);
                    const age = raw - cycle;
                    const spawnAng = hash01(i, cycle + 9.4) * Math.PI * 2;
                    const spawnRad = Math.sqrt(hash01(i, cycle + 10.7)) * 30;
                    const moveAng = hash01(i, cycle + 11.9) * Math.PI * 2;
                    const dist = (1 * age + 0.5 * (50 - 1) * age * age) * life;
                    const px = rbCx + Math.cos(spawnAng) * spawnRad + Math.cos(moveAng) * dist;
                    const py = rbCy + Math.sin(spawnAng) * spawnRad + Math.sin(moveAng) * dist;
                    const scale = 0.1 + (1.5 - 0.1) * age;
                    drawTintedSprite(
                        pTex,
                        lerpHexFast('#85888d', '#100f0c', age),
                        px, py, scale, moveAng,
                        0.24 * (1 - age)
                    );
                }

                // Draw Gravity Well (1:1 TagPro gravityWell: maxParticles 40, r 240, speed 1->500, alpha 0->1, scale 0.5->0.15, rotSpeed 90..180, life 0.9..1.0)
                const gvCx = 8 * T + 20, gvCy = 8 * T + 20;

                for (let i = 0; i < 40; i++) {
                    const life = 0.9 + hash01(i, 13.1) * 0.1;
                    const raw = nowSec / life + i * 0.271828;
                    const cycle = Math.floor(raw);
                    const age = raw - cycle;
                    const ringAng = hash01(i, cycle + 14.5) * Math.PI * 2;
                    const inwardDist = (1 * age + 0.5 * 499 * age * age) * life;
                    const curRad = Math.max(0, 240 - inwardDist);
                    const px = gvCx + Math.cos(ringAng) * curRad;
                    const py = gvCy + Math.sin(ringAng) * curRad;
                    if (px < -16 || px > canvas.width + 16 || py < -16 || py > canvas.height + 16) continue;
                    const rotSpeedRad = ((90 + hash01(i, cycle + 15.8) * 90) * Math.PI) / 180;
                    const rot = ringAng + Math.PI + rotSpeedRad * life * age;
                    const scale = 0.5 + (0.15 - 0.5) * age;
                    drawTintedSprite(
                        i % 2 === 0 ? pTex : fTex,
                        '#000000',
                        px, py, scale, rot,
                        1.0 * age
                    );
                }
            } // <-- closes if (isCluttered)

            // Layer 6: Interactive Hover Highlight
            if (hoveredTile) {
                ctx.save();
                ctx.fillStyle = hoveredTile.isSingle ? 'rgba(92, 184, 92, 0.25)' : 'rgba(212, 175, 55, 0.22)';
                ctx.fillRect(hoveredTile.px, hoveredTile.py, hoveredTile.w, hoveredTile.h);
                ctx.strokeStyle = hoveredTile.isSingle ? '#7ee87e' : '#ffd700';
                ctx.lineWidth = 2;
                ctx.strokeRect(hoveredTile.px + 1, hoveredTile.py + 1, hoveredTile.w - 2, hoveredTile.h - 2);
                ctx.restore();
            }

            // Layer 7: Reverse Hover Highlight (outside if (isCluttered) so it works in BOTH Clean and Cluttered!)
            if (!hoveredTile && externalHighlight) {
                const { cellKeys, files, isSingle, scope } = externalHighlight;
                const fill = isSingle ? 'rgba(0, 229, 255, 0.28)' : 'rgba(255, 215, 0, 0.24)';
                const stroke = isSingle ? '#00e5ff' : '#ffd700';

                const drawHighlightShape = (box, isGhost = false) => {
                    const [bx, by, bw = T, bh = T, tri = null] = box;
                    ctx.save();
                    if (isGhost) {
                        ctx.setLineDash([4, 3]);
                        ctx.fillStyle = 'rgba(255, 209, 102, 0.10)';
                        ctx.strokeStyle = '#ffd166';
                    } else {
                        ctx.fillStyle = fill;
                        ctx.strokeStyle = stroke;
                    }
                    ctx.lineWidth = 2;

                    if (tri) {
                        // Exposed floor triangle opposite the 45° wall half:
                        // 1.1 (BL wall) -> TR floor, 1.2 (TL wall) -> BR floor, 1.3 (TR wall) -> BL floor, 1.4 (BR wall) -> TL floor
                        const pts = tri === 1.1 ? [[bx, by], [bx + T, by], [bx + T, by + T]]
                        : tri === 1.2 ? [[bx + T, by], [bx + T, by + T], [bx, by + T]]
                        : tri === 1.3 ? [[bx, by], [bx + T, by + T], [bx, by + T]]
                        : [[bx, by], [bx + T, by], [bx, by + T]]; // 1.4
                        ctx.beginPath();
                        ctx.moveTo(pts[0][0], pts[0][1]);
                        ctx.lineTo(pts[1][0], pts[1][1]);
                        ctx.lineTo(pts[2][0], pts[2][1]);
                        ctx.closePath();
                        ctx.fill();
                        ctx.clip();
                        ctx.lineWidth = 3;
                        ctx.stroke();
                    } else {
                        ctx.fillRect(bx, by, bw, bh);
                        ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
                    }
                    ctx.restore();
                };

                const visibleBoxes = [];
                const ghostBoxes = [];

                if (cellKeys && cellKeys.size > 0) {
                    if (['13,4', '14,4', '15,4', '13,5'].some(k => cellKeys.has(k))) {
                        for (let gy = 0; gy < GRID_H; gy++) {
                            for (let gx = 0; gx < GRID_W; gx++) {
                                const ch = ARENA_MAP[gy][gx];
                                if (ch === 1) continue;
                                let sx = 13, sy = 4, tri = null;
                                if (typeof ch === 'number') {
                                    tri = ch;
                                    if (gy === 2) { sx = 14; sy = 4; }
                                    else if (gy === 14) { sx = 15; sy = 4; }
                                    else if (gy >= 7 && gy <= 9) { sx = 13; sy = 5; }
                                } else {
                                    if (ch === 'r') { sx = 14; sy = 4; }
                                    else if (ch === 'b') { sx = 15; sy = 4; }
                                    else if (ch === 's') { sx = 13; sy = 5; }
                                }
                                if (cellKeys.has(`${sx},${sy}`)) visibleBoxes.push([gx * T, gy * T, T, T, tri]);
                            }
                        }
                    }

                    let visMars = false, ghostMars = false;
                    for (const item of TILE_OVERLAYS) {
                        if (!cellKeys.has(`${item.tx},${item.ty}`)) continue;
                        const isHiddenClutter = Boolean(item.clutter && !isCluttered);
                        const isMars = (item.tx === 12 || item.tx === 13) && (item.ty === 9 || item.ty === 10);
                        if (isMars && !isSingle) {
                            if (isHiddenClutter) {
                                if (!ghostMars) { ghostBoxes.push([3 * T, 14 * T, 2 * T, 2 * T]); ghostMars = true; }
                            } else if (!visMars) {
                                visibleBoxes.push([3 * T, 14 * T, 2 * T, 2 * T]);
                                visMars = true;
                            }
                        } else {
                            (isHiddenClutter ? ghostBoxes : visibleBoxes).push([item.x * T, item.y * T, T, T]);
                        }
                    }

                    if (cellKeys.has('13,0')) {
                        (isCluttered ? visibleBoxes : ghostBoxes).push([8 * T, 8 * T, T, T]);
                    }

                    const ballSpots = balls.map(b => ({ key: b.tx + ',' + b.ty, x: b.x, y: b.y, clutter: b.clutter }));

                    for (const b of ballSpots) {
                        if (!cellKeys.has(b.key)) continue;
                        (b.clutter && !isCluttered ? ghostBoxes : visibleBoxes).push([b.x, b.y, T, T]);
                    }
                }

                if (files && files.size > 0) {
                    for (const ap of ANIM_PLACEMENTS) {
                        if (!files.has(ap.file)) continue;
                        if (scope === 'active' && ap.cooldown) continue;
                        if (scope === 'cooldown' && !ap.cooldown) continue;
                        (ap.clutter && !isCluttered ? ghostBoxes : visibleBoxes).push([ap.x * T, ap.y * T, T, T]);
                    }
                    if (files.has('splats.png')) {
                        if (scope !== 'cooldown') visibleBoxes.push([2.2 * T, 1 * T, 60, 60]);
                        if (scope !== 'active') visibleBoxes.push([9 * T + 6, 14 * T + 6, 60, 60]);
                    }
                }

                if (visibleBoxes.length > 0) {
                    visibleBoxes.forEach(box => drawHighlightShape(box, false));
                } else if (ghostBoxes.length > 0) {
                    ghostBoxes.forEach(box => drawHighlightShape(box, true));
                    ctx.save();
                    ctx.font = '600 11px sans-serif';
                    const label = 'Hidden in Clean mode — switch to Cluttered to view';
                    const padX = 10;
                    const pillW = ctx.measureText(label).width + padX * 2;
                    const pillH = 22;
                    const pillX = (canvas.width - pillW) / 2;
                    const pillY = canvas.height - pillH - 8;
                    ctx.fillStyle = 'rgba(22, 24, 29, 0.92)';
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.roundRect(pillX, pillY, pillW, pillH, 4);
                    ctx.fill();
                    ctx.stroke();
                    ctx.fillStyle = '#ffd166';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(label, canvas.width / 2, pillY + pillH / 2);
                    ctx.restore();
                }
            }
        }

        const alphaSampleCanvas = document.createElement('canvas');
        alphaSampleCanvas.width = 1;
        alphaSampleCanvas.height = 1;
        const alphaSampleCtx = alphaSampleCanvas.getContext('2d', { willReadFrequently: true });

        function isSpritePixelOpaque(source, sx, sy, sw, sh, localX, localY, destW, destH) {
            if (!source || localX < 0 || localY < 0 || localX >= destW || localY >= destH) return false;
            const srcX = Math.floor(sx + (localX / destW) * sw);
            const srcY = Math.floor(sy + (localY / destH) * sh);
            alphaSampleCtx.clearRect(0, 0, 1, 1);
            try {
                alphaSampleCtx.drawImage(source, srcX, srcY, 1, 1, 0, 0, 1, 1);
                return alphaSampleCtx.getImageData(0, 0, 1, 1).data[3] > 20;
            } catch (_) {
                return true;
            }
        }

        function getHitTarget(px, py, isShift) {
            const gx = Math.floor(px / T);
            const gy = Math.floor(py / T);
            if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return null;

            const makeCellTarget = (tx, ty, boxPx, boxPy, boxW = T, boxH = T) => {
                const group = cellToGroup.get(`${tx},${ty}`);
                if (!group) return null;
                if (isShift) {
                    const name = Config.SINGLE_TILE_NAMES[`${tx},${ty}`]
                    || (tx < 12 ? `Wall Tile (Row ${ty + 1}, Col ${tx + 1})` : `Tile (Row ${ty + 1}, Col ${tx + 1})`);
                    return {
                        kind: 'cells',
                        id: `single_${tx}_${ty}`,
                        title: name,
                        tx,
                        ty,
                        cells: [Array.of(tx, ty)],
                        isSingle: true,
                        highlight: { gx, gy, px: boxPx, py: boxPy, w: boxW, h: boxH, isSingle: true }
                    };
                }
                return {
                    kind: 'cells',
                    id: group.id,
                    title: group.name,
                    tx,
                    ty,
                    cells: group.cells,
                    isSingle: false,
                    highlight: { gx, gy, px: boxPx, py: boxPy, w: boxW, h: boxH, isSingle: false }
                };
            };

            // 1. Balls (pixel-accurate alpha check so transparent corners fall through)
            for (const b of balls) {
                if (b.clutter && !isCluttered) continue;
                if (isSpritePixelOpaque(CanvasEngine.compositeCanvas, b.tx * T, b.ty * T, T, T, px - b.x, py - b.y, T, T)) {
                    return makeCellTarget(b.tx, b.ty, b.x, b.y);
                }
            }

            // 2. Cluttered Gravity Well center tile at (8, 8)
            if (isCluttered && gx === 8 && gy === 8) {
                if (isSpritePixelOpaque(CanvasEngine.compositeCanvas, 13 * T, 0, T, T, px - 8 * T, py - 8 * T, T, T)) {
                    return makeCellTarget(13, 0, 8 * T, 8 * T);
                }
            }

            // 3. Map Objects (flags, gates, bombs, spikes, power-ups, buttons, Mars Ball)
            for (let i = TILE_OVERLAYS.length - 1; i >= 0; i--) {
                const item = TILE_OVERLAYS[i];
                if (item.clutter && !isCluttered) continue;
                if (item.ty === 5 && (item.tx === 14 || item.tx === 15)) continue;
                if (item.x === gx && item.y === gy) {
                    if (isSpritePixelOpaque(CanvasEngine.compositeCanvas, item.tx * T, item.ty * T, T, T, px - gx * T, py - gy * T, T, T)) {
                        const isMarsBall = (item.tx === 12 || item.tx === 13) && (item.ty === 9 || item.ty === 10);
                        if (isMarsBall && !isShift) {
                            return makeCellTarget(item.tx, item.ty, 3 * T, 14 * T, 2 * T, 2 * T);
                        }
                        return makeCellTarget(item.tx, item.ty, gx * T, gy * T);
                    }
                }
            }

            // 4. Splats (above portals/boosts, alpha-checked; Shift targets Red vs. Blue half independently)
            const splatImg = getExtraImg('splats.png');
            const splatBoxes = [
                { x: 2.2 * T, y: 1 * T, w: 60, h: 60, sy: 0, scope: 'active', label: 'Red Splats' },
                { x: 9 * T + 6, y: 14 * T + 6, w: 60, h: 60, sy: 120, scope: 'cooldown', label: 'Blue Splats' }
            ];
            for (const sb of splatBoxes) {
                if (splatImg && isSpritePixelOpaque(splatImg, 0, sb.sy, 120, 120, px - sb.x, py - sb.y, sb.w, sb.h)) {
                    const splatItem = Config.STATIC_EXTRAS.find(it => it.file === 'splats.png');
                    if (splatItem) {
                        return {
                            kind: 'extra',
                            file: 'splats.png',
                            isStatic: true,
                            initialScope: isShift ? sb.scope : undefined,
                            title: isShift ? sb.label : splatItem.label,
                            items: [splatItem],
                            isSingle: isShift,
                            highlight: { gx, gy, px: sb.x, py: sb.y, w: sb.w, h: sb.h, isSingle: isShift }
                        };
                    }
                }
            }

            // 5. Portals & Boosts (alpha-checked against current animation frame)
            const frameIdx = animFrame % 4;
            for (let i = ANIM_PLACEMENTS.length - 1; i >= 0; i--) {
                const ap = ANIM_PLACEMENTS[i];
                if (ap.clutter && !isCluttered) continue;
                if (ap.x === gx && ap.y === gy) {
                    const img = getExtraImg(ap.file);
                    const sx = ap.cooldown ? 4 * T : frameIdx * T;
                    if (img && isSpritePixelOpaque(img, sx, 0, T, T, px - gx * T, py - gy * T, T, T)) {
                        const group = Config.ANIMATED_GROUPS.find(g => g.items.some(it => it.file === ap.file));
                        const item = group?.items.find(it => it.file === ap.file);
                        if (group && item) {
                            return {
                                kind: 'extra',
                                file: ap.file,
                                isStatic: false,
                                initialScope: isShift ? (ap.cooldown ? 'cooldown' : 'active') : undefined,
                                title: isShift ? item.label : group.name,
                                items: isShift ? [item] : group.items,
                                isSingle: isShift,
                                highlight: { gx, gy, px: gx * T, py: gy * T, w: T, h: T, isSingle: isShift }
                            };
                        }
                    }
                }
            }

            // 6. Endzones (sit on floor)
            for (const item of TILE_OVERLAYS) {
                if (item.ty === 5 && (item.tx === 14 || item.tx === 15) && item.x === gx && item.y === gy) {
                    return makeCellTarget(item.tx, item.ty, gx * T, gy * T);
                }
            }

            // 7. Base Walls & Floor Tiles (sample the wall quadrant directly on compositeCanvas so transparent 45° halves fall through to floor)
            const ch = ARENA_MAP[gy][gx];
            if (typeof ch === 'number') {
                const localX = px - gx * T;
                const localY = py - gy * T;
                const subCol = localX >= Q ? 1 : 0;
                const subRow = localY >= Q ? 1 : 0;
                const quadIdx = subRow === 0 ? subCol : (subCol === 1 ? 2 : 3);
                const quadCode = COMPUTED_WALL_MAP[gx]?.[gy]?.[quadIdx];
                const coords = quadCode ? WALL_QUADS[quadCode] : null;
                const isWallOpaque = ch === 1 || (coords && isSpritePixelOpaque(
                    CanvasEngine.compositeCanvas,
                    coords[0] * T, coords[1] * T, Q, Q,
                    localX - subCol * Q, localY - subRow * Q, Q, Q
                ));
                if (isWallOpaque) {
                    const wx = coords ? Math.floor(coords[0]) : 5;
                    const wy = coords ? Math.floor(coords[1]) : 5;
                    return makeCellTarget(wx, wy, gx * T, gy * T);
                }
            }
            let sx = 13, sy = 4;
            if (typeof ch === 'number') {
                if (gy === 2) { sx = 14; sy = 4; }
                else if (gy === 14) { sx = 15; sy = 4; }
                else if (gy >= 7 && gy <= 9) { sx = 13; sy = 5; }
            } else {
                if (ch === 'r') { sx = 14; sy = 4; }
                else if (ch === 'b') { sx = 15; sy = 4; }
                else if (ch === 's') { sx = 13; sy = 5; }
            }
            return makeCellTarget(sx, sy, gx * T, gy * T);
        }

        function startLoop() {
            if (rafId !== null) return;
            lastTickTime = performance.now();
            const tick = now => {
                rafId = requestAnimationFrame(tick);
                const dt = lastTickTime !== null ? Math.min(now - lastTickTime, 100) : 0;
                lastTickTime = now;
                if (!isAnimating || document.hidden) return;
                elapsedMs += dt;
                stepLiveSpeedWake(dt / 1000);
                if (elapsedMs - lastStepElapsed >= 165) {
                    animFrame = (animFrame + 1) % 64;
                    lastStepElapsed = elapsedMs;
                }
                render(false);
            };
            rafId = requestAnimationFrame(tick);
        }

        function stopLoop() {
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            lastTickTime = null;
        }

        return {
            canvas,
            get isAnimating() { return isAnimating; },
            setAnimating(val) {
                isAnimating = Boolean(val);
                lastTickTime = performance.now();
                render(false);
            },
            get isCluttered() { return isCluttered; },
            setCluttered(val) { isCluttered = Boolean(val); staticDirty = true; render(true); },
            getHitTarget,
            setHoveredTile(tile) {
                const prev = hoveredTile;
                hoveredTile = tile;
                if ((prev !== null) !== (tile !== null) || prev?.px !== tile?.px || prev?.py !== tile?.py || prev?.w !== tile?.w || prev?.h !== tile?.h || prev?.isSingle !== tile?.isSingle) {
                    if (!isAnimating) render(false);
                }
            },
            setExternalHighlight(ext) {
                externalHighlight = ext;
                if (!isAnimating) render(false);
            },
            refreshExtras,
            render: () => render(true),
            startLoop,
            stopLoop,
            findBallAt(px, py) {
                for (let i = balls.length - 1; i >= 0; i--) {
                    const b = balls[i];
                    if (b.clutter && !isCluttered) continue;
                    if (isSpritePixelOpaque(CanvasEngine.compositeCanvas, b.tx * T, b.ty * T, T, T, px - b.x, py - b.y, T, T)) {
                        return b;
                    }
                }
                return null;
            },
            beginBallDrag(ball, px, py) {
                activeDragBall = { ball, offsetX: px - ball.x, offsetY: py - ball.y };
                const ballIdx = balls.indexOf(ball);
                if (ballIdx >= 0) {
                    seedLiveParticlesFromCyclic(ballIdx);
                    const w = ballWakes[ballIdx];
                    w.mode = 'live';
                    w.liveVx = 0;
                    w.liveVy = 0;
                    w.prevX = ball.x;
                    w.prevY = ball.y;
                    w.spawnAccum = 0;
                }
            },
            updateBallDrag(px, py) {
                if (!activeDragBall) return false;
                const dragged = activeDragBall.ball;
                const targetX = px - activeDragBall.offsetX;
                const targetY = py - activeDragBall.offsetY;
                let curX = dragged.x;
                let curY = dragged.y;

                const visibleBalls = balls.filter(b => !b.clutter || isCluttered);
                const totalDist = Math.hypot(targetX - curX, targetY - curY);
                const steps = Math.max(1, Math.ceil(totalDist / 4));
                const stepX = (targetX - curX) / steps;
                const stepY = (targetY - curY) / steps;
                const minSep = 38; // 2 * TagPro ball radius (19px)

                for (let s = 0; s < steps; s++) {
                    const next = resolveWallCollisions(curX + stepX, curY + stepY);
                    dragged.x = next.x;
                    dragged.y = next.y;

                    for (let pass = 0; pass < 6; pass++) {
                        let anyOverlap = false;
                        for (let i = 0; i < visibleBalls.length; i++) {
                            for (let j = i + 1; j < visibleBalls.length; j++) {
                                const a = visibleBalls[i];
                                const b = visibleBalls[j];
                                const dx = b.x - a.x;
                                const dy = b.y - a.y;
                                const dist = Math.hypot(dx, dy);
                                if (dist >= minSep) continue;

                                anyOverlap = true;
                                const nx = dist > 0.001 ? dx / dist : 1;
                                const ny = dist > 0.001 ? dy / dist : 0;
                                const overlap = minSep - dist;

                                // Dragged ball pushes with full weight; passive pairs split 50/50
                                const wA = a === dragged ? 0 : (b === dragged ? 1 : 0.5);
                                const wB = 1 - wA;

                                if (wA > 0) {
                                    const posA = resolveWallCollisions(a.x - nx * overlap * wA, a.y - ny * overlap * wA);
                                    a.x = posA.x;
                                    a.y = posA.y;
                                }
                                if (wB > 0) {
                                    const posB = resolveWallCollisions(b.x + nx * overlap * wB, b.y + ny * overlap * wB);
                                    b.x = posB.x;
                                    b.y = posB.y;
                                }

                                // If pushed ball hit a wall, push the other ball back by any remaining overlap
                                const rem = minSep - Math.hypot(b.x - a.x, b.y - a.y);
                                if (rem > 0.01) {
                                    if (wB > 0) {
                                        const backA = resolveWallCollisions(a.x - nx * rem, a.y - ny * rem);
                                        a.x = backA.x;
                                        a.y = backA.y;
                                    } else {
                                        const backB = resolveWallCollisions(b.x + nx * rem, b.y + ny * rem);
                                        b.x = backB.x;
                                        b.y = backB.y;
                                    }
                                }
                            }
                        }
                        if (!anyOverlap) break;
                    }
                    curX = dragged.x;
                    curY = dragged.y;
                }

                if (!isAnimating) render(false);
                return true;
            },
            endBallDrag() {
                if (activeDragBall) {
                    const ballIdx = balls.indexOf(activeDragBall.ball);
                    if (ballIdx >= 0) {
                        const w = ballWakes[ballIdx];
                        const rawSpeed = Math.hypot(w.liveVx, w.liveVy);
                        if (rawSpeed >= SPEED_THRESHOLD && w.particles.length > 0) {
                            const dirX = w.liveVx / rawSpeed;
                            const dirY = w.liveVy / rawSpeed;
                            const cx = activeDragBall.ball.x + 20;
                            const cy = activeDragBall.ball.y + 20;

                            let sumAlong = 0;
                            let sumAge = 0;
                            for (const p of w.particles) {
                                const along = -((p.x - cx) * dirX + (p.y - cy) * dirY);
                                if (along > 0 && p.ageSec > 0) {
                                    sumAlong += along;
                                    sumAge += p.ageSec;
                                }
                            }

                            const exactWakeSpeed = sumAge > 0.05 ? (sumAlong / sumAge) : 0;
                            if (exactWakeSpeed > 5) {
                                w.mode = 'locked';
                                w.dirX = dirX;
                                w.dirY = dirY;
                                w.speed = Math.min(MAX_TRAIL_SPEED, exactWakeSpeed);
                                w.count = w.particles.length;
                            } else {
                                w.mode = 'none';
                                w.speed = 0;
                                w.count = 0;
                            }
                        } else {
                            w.mode = 'none';
                            w.speed = 0;
                            w.count = 0;
                        }
                        w.particles.length = 0;
                    }
                }
                activeDragBall = null;
            },
            get isDraggingBall() { return activeDragBall !== null; },
            isBallMoved,
            resetBalls,
            clearCache() { tintedCache.clear(); lerpColorCache.clear(); },
            invalidate() { staticDirty = true; }
        };
    })();

    // =========================================================================
    // 9. UNDO / REDO HISTORY
    // =========================================================================
    const HistoryManager = (() => {
        const stack = [];
        let index = -1;
        let isRestoring = false;

        function encodeExtraRef(val) {
            if (val === null || val === undefined) return { type: 'none' };
            if (State.isCustomUrlAssignment(val)) return { type: 'url', url: val };
            return { type: 'slug', slug: State.packs[val]?.slug || 'classic' };
        }

        function decodeExtraRef(ref, slugToIdx) {
            if (!ref || ref.type === 'none') return null;
            if (ref.type === 'url') return ref.url;
            return slugToIdx.has(ref.slug) ? slugToIdx.get(ref.slug) : null;
        }

        function capture() {
            const cellsRef = {};
            for (const [key, val] of Object.entries(State.cellAssignments)) {
                cellsRef[key] = State.isCellCustom(val) ? val : (State.packs[val]?.slug || 'classic');
            }
            const extrasRef = {};
            for (const item of Config.ALL_EXTRA_ITEMS) {
                extrasRef[item.file] = encodeExtraRef(State.extraAssignments[item.file]);
            }
            const baselineRef = {};
            for (const [file, val] of Object.entries(State.customBaselineExtras)) {
                baselineRef[file] = encodeExtraRef(val);
            }
            const customPack = State.packs.find(p => p.slug === Config.CUSTOM_SLUG);
            return {
                baseSlug: State.basePack?.slug || 'classic',
                cellsRef,
                extrasRef,
                baselineRef,
                recolorMeta: JSON.parse(JSON.stringify(State.recolorMeta)),
                presetBaseline: State.presetBaseline ? JSON.parse(JSON.stringify(State.presetBaseline)) : null,
                customPackData: customPack ? { name: customPack.name, url: customPack.url, img: customPack.img, extras: { ...customPack.extras } } : null
            };
        }

        function snapshotsEqual(a, b) {
            if (!a || !b || a.baseSlug !== b.baseSlug) return false;
            if ((a.presetBaseline?.name || '') !== (b.presetBaseline?.name || '')) return false;
            if ((a.customPackData?.url || '') !== (b.customPackData?.url || '')) return false;
            if ((a.customPackData?.name || '') !== (b.customPackData?.name || '')) return false;
            if (JSON.stringify(a.recolorMeta || {}) !== JSON.stringify(b.recolorMeta || {})) return false;
            for (const key of Object.keys(a.cellsRef)) {
                if (a.cellsRef[key] !== b.cellsRef[key]) return false;
            }
            for (const item of Config.ALL_EXTRA_ITEMS) {
                const ea = a.extrasRef[item.file], eb = b.extrasRef[item.file];
                if (ea?.type !== eb?.type || ea?.slug !== eb?.slug || ea?.url !== eb?.url) return false;
            }
            return true;
        }

        function push() {
            if (isRestoring) return;
            const snap = capture();
            if (snapshotsEqual(stack[index], snap)) return;
            stack.splice(index + 1);
            stack.push(snap);
            if (stack.length > Config.MAX_HISTORY) stack.shift();
            else index++;
        }

        async function restore(snap, onRestored) {
            isRestoring = true;
            try {
                const existingCustomIdx = State.packs.findIndex(p => p.slug === Config.CUSTOM_SLUG);
                if (snap.customPackData) {
                    const restoredPack = {
                        name: snap.customPackData.name || 'Custom Tiles',
                        slug: Config.CUSTOM_SLUG,
                        url: snap.customPackData.url,
                        img: snap.customPackData.img,
                        extras: { ...snap.customPackData.extras }
                    };
                    if (existingCustomIdx >= 0) State.packs[existingCustomIdx] = restoredPack;
                    else State.packs.unshift(restoredPack);
                } else if (existingCustomIdx >= 0) {
                    State.packs.splice(existingCustomIdx, 1);
                }

                const slugToIdx = new Map(State.packs.map((p, i) => [p.slug, i]));
                State.basePackIndex = slugToIdx.get(snap.baseSlug) ?? 0;

                const neededIndices = new Set([State.basePackIndex]);
                const urlPromises = [];
                const customTokenCoords = new Map();
                for (const [key, token] of Object.entries(snap.cellsRef)) {
                    if (State.isCellCustom(token)) {
                        State.cellAssignments[key] = token;
                        const [cx, cy] = key.split(',').map(Number);
                        if (Number.isFinite(cx) && Number.isFinite(cy)) {
                            let arr = customTokenCoords.get(token);
                            if (!arr) { arr = []; customTokenCoords.set(token, arr); }
                            arr.push([cx, cy]);
                        }
                    } else {
                        const idx = slugToIdx.get(token) ?? State.basePackIndex;
                        State.cellAssignments[key] = idx;
                        neededIndices.add(idx);
                    }
                }
                for (const [token, coords] of customTokenCoords.entries()) {
                    urlPromises.push(ImageLoader.loadExternalCORS(token).then(img => {
                        if (img) {
                            const isCropped = img.naturalWidth !== Config.COLS * Config.TILE_SIZE || img.naturalHeight !== Config.ROWS * Config.TILE_SIZE;
                            CanvasEngine.registerCustomCellImage(token, img, isCropped ? CanvasEngine.getBoundingBox(coords) : null);
                        }
                    }));
                }

                for (const item of Config.ALL_EXTRA_ITEMS) {
                    const val = decodeExtraRef(snap.extrasRef[item.file], slugToIdx);
                    State.extraAssignments[item.file] = val;
                    if (State.isCustomUrlAssignment(val)) urlPromises.push(ImageLoader.loadExternalCORS(val));
                }

                State.customBaselineExtras = {};
                for (const [file, ref] of Object.entries(snap.baselineRef || {})) {
                    State.customBaselineExtras[file] = decodeExtraRef(ref, slugToIdx);
                }
                State.recolorMeta = snap.recolorMeta ? JSON.parse(JSON.stringify(snap.recolorMeta)) : {};
                State.presetBaseline = snap.presetBaseline ? JSON.parse(JSON.stringify(snap.presetBaseline)) : null;

                await Promise.all([
                    ...Array.from(neededIndices).map(idx => ImageLoader.loadPackImage(State.packs[idx])),
                    ...urlPromises
                ]);

                Storage.saveState();
            } finally {
                isRestoring = false;
            }
            if (onRestored) await onRestored();
        }

        return {
            get canUndo() { return !isRestoring && index > 0; },
            get canRedo() { return !isRestoring && index < stack.length - 1; },
            push,
            undo(onRestored) { if (!isRestoring && index > 0) restore(stack[--index], onRestored); },
            redo(onRestored) { if (!isRestoring && index < stack.length - 1) restore(stack[++index], onRestored); }
        };
    })();

    // =========================================================================
    // 10. UI HELPERS & CONSOLIDATED STYLES
    // =========================================================================
    const UIHelpers = (() => {
        function injectStyles() {
            if (document.getElementById('tp-mixer-anim-styles')) return;
            const grainTileUrl = (() => {
                const c = document.createElement('canvas');
                c.width = 64;
                c.height = 64;
                const ctx = c.getContext('2d');
                const img = ctx.createImageData(64, 64);
                let seed = 1337;
                for (let i = 0; i < img.data.length; i += 4) {
                    seed = (seed * 1664525 + 1013904223) >>> 0;
                    const v = (seed >>> 24) & 0xff;
                    img.data[i] = v;
                    img.data[i + 1] = v;
                    img.data[i + 2] = v;
                    img.data[i + 3] = 255;
                }
                ctx.putImageData(img, 0, 0);
                return c.toDataURL('image/png');
            })();

            const style = document.createElement('style');
            style.id = 'tp-mixer-anim-styles';
            style.textContent = `
                .tp-metal-grain::before {
                    content: '';
                    position: absolute;
                    inset: 0;
                    border-radius: inherit;
                    background-image: url("${grainTileUrl}");
                    background-size: 64px 64px;
                    background-repeat: repeat;
                    mix-blend-mode: overlay;
                    opacity: 0.14;
                    pointer-events: none;
                    z-index: 0;
                }
                @keyframes tpMixerSpriteLoop {
                    0%   { background-position: 0% 0%; }
                    100% { background-position: 100% 0%; }
                }
                .tp-mixer-anim-active {
                    background-size: 500% 100%;
                    background-repeat: no-repeat;
                    image-rendering: pixelated;
                    animation: tpMixerSpriteLoop 0.66s steps(4) infinite;
                }
                .tp-mixer-anim-inactive {
                    background-size: 500% 100%;
                    background-position: 100% 0%;
                    background-repeat: no-repeat;
                    image-rendering: pixelated;
                }
                #tp-mixer-backdrop, #tp-mixer-backdrop *,
                [data-tp-submodal="true"], [data-tp-submodal="true"] *,
                #tp-rpg-launcher-cluster, #tp-rpg-launcher-cluster * {
                    user-select: none;
                    -webkit-user-select: none;
                }
                #tp-mixer-backdrop ::-webkit-scrollbar,
                [data-tp-submodal="true"] ::-webkit-scrollbar {
                    width: 8px;
                    height: 8px;
                }
                #tp-mixer-backdrop ::-webkit-scrollbar-track,
                [data-tp-submodal="true"] ::-webkit-scrollbar-track {
                    background: #16171b;
                    border-radius: 4px;
                }
                #tp-mixer-backdrop ::-webkit-scrollbar-thumb,
                [data-tp-submodal="true"] ::-webkit-scrollbar-thumb {
                    background: #3c404c;
                    border-radius: 4px;
                    border: 1px solid #16171b;
                }
                #tp-mixer-backdrop ::-webkit-scrollbar-thumb:hover,
                [data-tp-submodal="true"] ::-webkit-scrollbar-thumb:hover {
                    background: #525766;
                }
                #tp-mixer-backdrop span,
                [data-tp-submodal="true"] span {
                    font-variant-numeric: tabular-nums;
                }

                .tp-btn {
                    background-color: #2c303a;
                    background-image: linear-gradient(155deg, #363b47 0%, #262932 100%);
                    color: #e2e5ed;
                    border-top: 1px solid #6e7587;
                    border-left: 1px solid #5e6475;
                    border-right: 1px solid #23262f;
                    border-bottom: 1px solid #1b1e26;
                    border-radius: 4px;
                    padding: 5px 10px;
                    font-size: 12px;
                    cursor: pointer;
                    outline: none;
                    font-family: sans-serif;
                    text-shadow: 0 -1px 0 rgba(0, 0, 0, 0.85), 0 1px 0 rgba(255, 255, 255, 0.1);
                    box-shadow: 1px 2px 3px rgba(0, 0, 0, 0.5), inset 1px 1px 0 rgba(255, 255, 255, 0.1);
                    transition: background 0.12s ease, border-color 0.12s ease, box-shadow 0.12s ease, filter 0.12s ease;
                }
                .tp-btn:focus, .tp-btn:focus-visible {
                    outline: none;
                }
                .tp-btn:hover:not(:disabled):not(.tp-btn-latched) {
                    filter: brightness(1.12);
                    border-top-color: #8890a6;
                    border-left-color: #777f94;
                }
                .tp-btn.tp-btn-latched {
                    background-color: #161920;
                    background-image: linear-gradient(155deg, #13161c 0%, #1f242e 100%);
                    border-top-color: #0b0d11;
                    border-left-color: #0b0d11;
                    border-right-color: #626b80;
                    border-bottom-color: #626b80;
                    box-shadow: inset 3px 3px 6px rgba(0, 0, 0, 0.94), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.85), inset -1px -1px 0 rgba(255, 255, 255, 0.2), 1px 1px 0 rgba(255, 255, 255, 0.14);
                }
                .tp-btn.tp-btn-latched:hover:not(:disabled) {
                    filter: brightness(1.1);
                }
                .tp-btn:active:not(:disabled),
                .tp-btn:hover:active:not(:disabled) {
                    background-color: #181a20;
                    background-image: linear-gradient(155deg, #16181e 0%, #22252e 100%);
                    border-top-color: #0c0d11;
                    border-left-color: #0c0d11;
                    border-right-color: #687187;
                    border-bottom-color: #687187;
                    box-shadow: inset 3px 3px 6px rgba(0, 0, 0, 0.94), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.85), inset -1px -1px 0 rgba(255, 255, 255, 0.22), 1px 1px 0 rgba(255, 255, 255, 0.16);
                    filter: none;
                    transform: none;
                }
                .tp-btn > .tp-btn-inner {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: inherit;
                    transition: transform 0.06s ease;
                    pointer-events: none;
                }
                .tp-btn:active:not(:disabled) > *:not(.tp-no-shift),
                .tp-btn.tp-btn-latched > *:not(.tp-no-shift) {
                    transform: translate(1.5px, 1.5px);
                }
                .tp-btn:disabled { opacity: 0.42; cursor: not-allowed; }
                .tp-btn-primary {
                    background-color: #3a7bd5;
                    background-image: linear-gradient(155deg, #4b8ce6 0%, #2c66b8 100%);
                    color: #fff;
                    border-top: 1px solid #82b4fa;
                    border-left: 1px solid #6ca3f0;
                    border-right: 1px solid #1d4682;
                    border-bottom: 1px solid #163666;
                    font-weight: 600;
                    text-shadow: 0 1px 2px rgba(10, 28, 58, 0.85);
                }
                .tp-btn-danger {
                    background-color: #b83232;
                    background-image: linear-gradient(155deg, #cf4242 0%, #962222 100%);
                    color: #fff;
                    border-top: 1px solid #eb7a7a;
                    border-left: 1px solid #d96464;
                    border-right: 1px solid #5e1313;
                    border-bottom: 1px solid #470d0d;
                    font-weight: 600;
                    text-shadow: 0 1px 2px rgba(55, 6, 6, 0.85);
                }
                .tp-btn-green {
                    background-color: #2e7d32;
                    background-image: linear-gradient(155deg, #3c9641 0%, #236627 100%);
                    color: #fff;
                    border: 1px solid #68c46c;
                    font-weight: 600;
                    text-shadow: 0 1px 2px rgba(2, 32, 5, 0.92), 0 -1px 0 rgba(160, 255, 165, 0.18);
                    box-shadow: 1px 2px 4px rgba(0, 0, 0, 0.55), inset 2px 3px 5px rgba(0, 32, 4, 0.62), inset -1px -1px 0 rgba(155, 245, 160, 0.28);
                }
                .tp-input {
                    background-color: #151515;
                    color: #fff;
                    border: 1px solid #555;
                    border-radius: 4px;
                    padding: 5px 8px;
                    font-size: 12px;
                    box-sizing: border-box;
                }
                .tp-badge-mod {
                    background-color: #253b25;
                    color: #8ce68c;
                    border: 1px solid #487848;
                    border-radius: 3px;
                    padding: 1px 5px;
                    font-size: 10px;
                }
                .tp-picker-card {
                    background-color: #181818;
                    border: 1px solid #3c3c3c;
                    border-radius: 6px;
                    padding: 8px;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 6px;
                    cursor: pointer;
                    transition: transform 0.12s ease, border-color 0.12s ease, background-color 0.12s ease, box-shadow 0.12s ease;
                }
                .tp-picker-card:hover {
                    background-color: #252218;
                    border-color: #ffd700;
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(255, 215, 0, 0.18);
                }
                .tp-picker-card.is-selected {
                    background-color: #253323;
                    border: 2px solid #5cb85c;
                }
                .tp-picker-card.is-selected:hover {
                    border-color: #8ce68c;
                    box-shadow: 0 4px 12px rgba(92, 184, 92, 0.25);
                }
                @keyframes tpLcdGlitch {
                    0%, 94.5%, 100% {
                        transform: translate(0, 0);
                        filter: brightness(1);
                        clip-path: inset(0 0 0 0);
                    }
                    95.5% {
                        transform: translate(-1.5px, 0);
                        filter: brightness(1.25);
                        clip-path: inset(18% 0 42% 0);
                    }
                    96.8% {
                        transform: translate(1.5px, 0);
                        filter: brightness(0.82);
                        clip-path: inset(52% 0 12% 0);
                    }
                    98% {
                        transform: translate(-0.5px, 0);
                        filter: brightness(1.15);
                        clip-path: inset(0 0 0 0);
                    }
                }
                .tp-status-pill {
                    position: relative;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    min-width: 124px;
                    flex: 1;
                    box-sizing: border-box;
                    font-family: ui-monospace, 'Cascadia Mono', 'Consolas', 'Courier New', monospace;
                    font-size: 10px;
                    letter-spacing: 0.4px;
                    line-height: 1.26;
                    padding: 4px 7px;
                    border-radius: 5px;
                    font-weight: 700;
                    white-space: pre-line;
                    text-align: center;
                    user-select: none;
                    overflow: hidden;
                    box-shadow:
                        inset 0 2px 7px rgba(0, 0, 0, 0.96),
                        inset 0 0 12px rgba(0, 0, 0, 0.78),
                        0 1px 0 rgba(255, 255, 255, 0.14);
                }
                .tp-status-pill::after {
                    content: '';
                    position: absolute;
                    inset: 0;
                    border-radius: 3px;
                    background: repeating-linear-gradient(
                        0deg,
                        rgba(0, 0, 0, 0.26) 0px,
                        rgba(0, 0, 0, 0.26) 1px,
                        transparent 1px,
                        transparent 3px
                    );
                    pointer-events: none;
                    animation: tpLcdGlitch 8.5s infinite;
                }
                .tp-status-ready {
                    background-color: #0e1a11;
                    color: #7ef28a;
                    border: 1px solid #2e5936;
                    text-shadow: 0 0 6px rgba(126, 242, 138, 0.55);
                }
                .tp-status-upload {
                    background-color: #1c150a;
                    color: #ffd166;
                    border: 1px solid #755b20;
                    text-shadow: 0 0 6px rgba(255, 209, 102, 0.55);
                }
                @keyframes tpPowerLedRipple {
                    0%, 94.5%, 100% { opacity: 1; filter: brightness(1); }
                    95.5% { opacity: 0.55; filter: brightness(0.7); }
                    96.8% { opacity: 0.95; filter: brightness(1.15); }
                    98%   { opacity: 0.65; filter: brightness(0.8); }
                }
                .tp-led-housing {
                    display: flex;
                    flex-direction: row;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    width: 100%;
                    box-sizing: border-box;
                    background-color: #101216;
                    border: 1px solid #262932;
                    border-radius: 4px;
                    padding: 3px 8px;
                    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.92), 0 1px 0 rgba(255, 255, 255, 0.06);
                    user-select: none;
                }
                #tp-mixer-backdrop .tp-led-dot.is-red {
                    background-color: #ff4d4d;
                    box-shadow: 0 0 6px rgba(255, 77, 77, 0.95), inset 0 1px 1px rgba(255, 220, 220, 0.8);
                    animation: tpPowerLedRipple 8.5s infinite;
                }
                .tp-led-row {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    line-height: 1;
                }
                #tp-mixer-backdrop .tp-led-dot,
                [data-tp-submodal="true"] .tp-led-dot, [data-tp-popover="true"] .tp-led-dot {
                    display: inline-block;
                    width: 6px;
                    height: 6px;
                    min-width: 6px;
                    min-height: 6px;
                    border-radius: 50%;
                    background-color: #262930;
                    border: 1px solid #0c0d10;
                    box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.12);
                    transition: background-color 0.16s ease, box-shadow 0.16s ease;
                    flex-shrink: 0;
                }
                #tp-mixer-backdrop .tp-led-label {
                    font-family: ui-monospace, 'Cascadia Mono', 'Consolas', monospace;
                    font-size: 8px;
                    line-height: 1;
                    font-weight: 700;
                    letter-spacing: 0.4px;
                    color: #8c94aa;
                }
                #tp-mixer-backdrop .tp-led-dot.is-green,
                [data-tp-submodal="true"] .tp-led-dot.is-green {
                    background-color: #69f07a;
                    box-shadow: 0 0 6px rgba(105, 240, 122, 0.95), inset 0 1px 1px rgba(255, 255, 255, 0.75);
                }
                #tp-mixer-backdrop .tp-led-dot.is-amber,
                [data-tp-submodal="true"] .tp-led-dot.is-amber {
                    background-color: #ffca47;
                    box-shadow: 0 0 6px rgba(255, 202, 71, 0.95), inset 0 1px 1px rgba(255, 255, 255, 0.75);
                }
                #tp-mixer-backdrop .tp-led-dot.is-cyan,
                [data-tp-submodal="true"] .tp-led-dot.is-cyan, [data-tp-popover="true"] .tp-led-dot.is-cyan {
                    background-color: #18ffff;
                    box-shadow: 0 0 7px rgba(24, 255, 255, 1), inset 0 1px 1px rgba(255, 255, 255, 0.85);
                }
                .tp-btn-latched,
                .tp-btn-latched:active:not(:disabled) {
                    transform: none !important;
                    box-shadow: inset 3px 3px 6px rgba(0, 0, 0, 0.92), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.78);
                }
                .tp-btn-latched > * {
                    transform: translate(2px, 2px);
                }
                .tp-btn.tp-btn-amber-lit {
                    border-top-color: #3a3014 !important;
                    border-left-color: #3a3014 !important;
                    border-right-color: #5c4b1e !important;
                    border-bottom-color: #5c4b1e !important;
                    color: #ffe866 !important;
                    text-shadow: 0 0 7px rgba(255, 215, 0, 0.65) !important;
                    background-color: #382d12 !important;
                    background-image: radial-gradient(circle at 54% 52%, rgba(255, 215, 0, 0.34), rgba(32, 25, 9, 0.96)) !important;
                    box-shadow: inset 3px 3px 6px rgba(0, 0, 0, 0.92), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.78), inset -1px -1px 0 rgba(255, 215, 0, 0.35) !important;
                }
                @keyframes tpRecolorPulse {
                    0%, 100% { filter: brightness(1); }
                    50%      { filter: brightness(1.22); }
                }
                .tp-recolor-armed {
                    animation: tpRecolorPulse 1.35s ease-in-out infinite;
                }
                @keyframes tpActiveEditPulse {
                    0%, 100% { border-color: #00e5ff; box-shadow: 0 0 0 0 rgba(0, 229, 255, 0.35); }
                    50%      { border-color: #80f2ff; box-shadow: 0 0 8px 1px rgba(0, 229, 255, 0.65); }
                }
                .tp-recolor-active-box {
                    animation: tpActiveEditPulse 1.8s ease-in-out infinite;
                }
                @keyframes tpHydraulicLift {
                    0%   { transform: scale(0.985, 0.94); filter: brightness(0.45); opacity: 1; }
                    15%  { transform: scale(0.985, 0.94); filter: brightness(0.52); opacity: 1; }
                    100% { transform: scale(1, 1); filter: brightness(1); opacity: 1; }
                }
                @keyframes tpHydraulicDrop {
                    0%   { transform: scale(1, 1); filter: brightness(1); opacity: 1; }
                    82%  { transform: scale(0.985, 0.94); filter: brightness(0.45); opacity: 1; }
                    100% { transform: scale(0.985, 0.94); filter: brightness(0.45); opacity: 1; }
                }
                .tp-recolor-bar-intro {
                    animation: tpHydraulicLift 0.62s cubic-bezier(0.25, 0.85, 0.35, 1) forwards;
                }
                .tp-recolor-bar-outro {
                    animation: tpHydraulicDrop 0.62s cubic-bezier(0.35, 0.1, 0.65, 1) forwards;
                }
                @keyframes tpResetBallsAppear {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(255, 209, 102, 0); background-color: #2a2a2a; }
                    50%      { box-shadow: 0 0 8px 2px rgba(255, 209, 102, 0.7); background-color: #3d3319; }
                }
                .tp-reset-balls-blink {
                    animation: tpResetBallsAppear 0.55s ease-in-out 2;
                }
                @keyframes tpDialogShrinkToCursor {
                    0%   { opacity: 1; transform: perspective(700px) scale(1) rotateX(0deg) rotateY(0deg); border-radius: 8px; filter: brightness(1); }
                    55%  { opacity: 0.92; transform: perspective(700px) scale(0.34) rotateX(16deg) rotateY(-12deg); border-radius: 26px; filter: brightness(1.12); }
                    100% { opacity: 0; transform: perspective(700px) scale(0.03) rotateX(24deg) rotateY(-18deg); border-radius: 50%; filter: brightness(1.25); }
                }
                .tp-dialog-shrinking {
                    animation: tpDialogShrinkToCursor 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards !important;
                    pointer-events: none !important;
                }
                .tp-stamp-cursor-lock, .tp-stamp-cursor-lock * {
                    cursor: url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2226%22%20height%3D%2226%22%20viewBox%3D%220%200%2016%2016%22%3E%3Cg%20transform%3D%22rotate(90%208%208)%22%3E%3Cpath%20d%3D%22M2%202h7v7H2V2zm9%203h3v9H5v-3h2v1h5V7h-1V5z%22%20fill%3D%22%23000%22%20stroke%3D%22%23000%22%20stroke-width%3D%221.8%22%20stroke-linejoin%3D%22round%22%2F%3E%3Cpath%20d%3D%22M2%202h7v7H2V2zm9%203h3v9H5v-3h2v1h5V7h-1V5z%22%20fill%3D%22%23f2f5fc%22%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E") 7 17, crosshair !important;
                }
                @keyframes tpStampInkPop {
                    0%   { opacity: 0.95; transform: translate(-50%, -50%) scale(0.25); border-width: 3px; }
                    60%  { opacity: 0.75; transform: translate(-50%, -50%) scale(1.15); border-width: 2px; }
                    100% { opacity: 0; transform: translate(-50%, -50%) scale(1.7); border-width: 1px; }
                }
                .tp-recolor-pop-ring {
                    position: fixed;
                    width: 44px;
                    height: 44px;
                    border-radius: 50%;
                    border: 3px solid #00e5ff;
                    background: radial-gradient(circle, rgba(0, 229, 255, 0.28) 0%, rgba(0, 229, 255, 0) 72%);
                    box-shadow: 0 0 16px rgba(0, 229, 255, 0.95), 0 0 4px #fff, inset 0 0 10px rgba(0, 229, 255, 0.65);
                    pointer-events: none;
                    z-index: 10010;
                    animation: tpStampInkPop 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }

                @keyframes tpMixedBadgePop {
                    0%   { transform: translateY(0) scale(1); box-shadow: 0 0 0 rgba(184, 50, 50, 0); }
                    22%  { transform: translateY(-5px) scale(1.16); box-shadow: 0 7px 14px rgba(0, 0, 0, 0.8), 0 0 10px rgba(255, 110, 110, 0.75); }
                    45%  { transform: translateY(-2px) scale(1.06); box-shadow: 0 4px 10px rgba(0, 0, 0, 0.65); }
                    70%  { transform: translateY(-4px) scale(1.13); box-shadow: 0 6px 13px rgba(0, 0, 0, 0.75), 0 0 8px rgba(255, 110, 110, 0.65); }
                    100% { transform: translateY(0) scale(1); box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45); }
                }
                .tp-mixed-badge-pop {
                    animation: tpMixedBadgePop 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }

                @keyframes tpFlyToCloud {
                    0%   { opacity: 1; transform: translate(0, 0) scale(1); filter: brightness(1.1); }
                    45%  { opacity: 0.95; transform: translate(12px, -36px) scale(0.85); filter: brightness(1.3) drop-shadow(0 0 8px rgba(126, 232, 126, 0.9)); }
                    100% { opacity: 0; transform: translate(28px, -78px) scale(0.22); filter: brightness(1.6) drop-shadow(0 0 12px rgba(126, 232, 126, 1)); }
                }
                .tp-fly-to-cloud {
                    position: fixed;
                    pointer-events: none;
                    z-index: 10012;
                    border-radius: 4px;
                    border: 1.5px solid #8ce68c;
                    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.75);
                    animation: tpFlyToCloud 0.48s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                }
                .tp-export-keycap {
                    will-change: transform;
                }
                .tp-export-keycap {
                    position: relative;
                    border-radius: 6px;
                    cursor: pointer;
                    user-select: none;
                    transition: transform 0.09s ease, box-shadow 0.14s ease, border-color 0.14s ease, background 0.14s ease, opacity 0.14s ease;
                }
                .tp-export-keycap.is-raised {
                    background-color: #242731;
                    background-image: linear-gradient(155deg, #2e323f 0%, #1e212a 100%);
                    border-top: 1px solid #5c6375;
                    border-left: 1px solid #4d5363;
                    border-right: 1px solid #16181f;
                    border-bottom: 1px solid #12141a;
                    box-shadow: 1px 2px 4px rgba(0, 0, 0, 0.55), inset 1px 1px 0 rgba(255, 255, 255, 0.08);
                    opacity: 0.62;
                }
                .tp-export-keycap.is-raised:hover {
                    opacity: 0.85;
                    border-top-color: #777f94;
                }
                .tp-export-keycap.is-raised .tp-export-specimen {
                    filter: brightness(0.66) saturate(0.82);
                    transition: filter 0.14s ease;
                }
                .tp-export-keycap.is-depressed .tp-export-specimen {
                    filter: brightness(1.03);
                    transition: filter 0.14s ease;
                }
                .tp-export-keycap.is-depressed {
                    background-color: #152218;
                    background-image: radial-gradient(circle at 50% 45%, rgba(110, 230, 125, 0.16), rgba(14, 22, 16, 0.96));
                    border-top: 1px solid #1e3322;
                    border-left: 1px solid #1e3322;
                    border-right: 1px solid #487850;
                    border-bottom: 1px solid #487850;
                    box-shadow: inset 3px 3px 7px rgba(0, 0, 0, 0.92), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.78), inset -1px -1px 0 rgba(126, 232, 126, 0.28);
                    transform: translate(1.5px, 1.5px);
                    opacity: 1;
                }
                .tp-export-keycap.is-hero.is-depressed {
                    box-shadow: inset 5px 5px 12px rgba(0, 0, 0, 0.95), inset 2px 2px 4px rgba(0, 0, 0, 0.85), inset -1.5px -1.5px 0 rgba(126, 232, 126, 0.34);
                    transform: translate(3px, 3px);
                }
                .tp-export-keycap.is-depressed.is-needs-upload {
                    background-color: #261e10;
                    background-image: radial-gradient(circle at 50% 45%, rgba(255, 209, 102, 0.18), rgba(26, 20, 10, 0.96));
                    border-top: 1px solid #3d3014;
                    border-left: 1px solid #3d3014;
                    border-right: 1px solid #8a6d28;
                    border-bottom: 1px solid #8a6d28;
                    box-shadow: inset 3px 3px 7px rgba(0, 0, 0, 0.92), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.78), inset -1px -1px 0 rgba(255, 209, 102, 0.3);
                }
                .tp-stamp-pop-ring {
                    position: fixed;
                    width: 32px;
                    height: 32px;
                    border-radius: 50%;
                    border: 3px solid #7ee87e;
                    box-shadow: 0 0 10px rgba(126, 232, 126, 0.8), inset 0 0 6px rgba(126, 232, 126, 0.45);
                    pointer-events: none;
                    z-index: 10010;
                    animation: tpStampInkPop 0.32s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                @keyframes tpStampSmokePuff {
                    0% {
                        opacity: 0.85;
                        transform: translate(-50%, -50%) translate(0px, 0px) scale(0.35);
                    }
                    55% {
                        opacity: 0.45;
                        transform: translate(-50%, -50%) translate(var(--dx), var(--dy)) scale(1.15);
                    }
                    100% {
                        opacity: 0;
                        transform: translate(-50%, -50%) translate(calc(var(--dx) * 1.45), calc(var(--dy) * 1.45)) scale(1.65);
                    }
                }
                .tp-stamp-smoke-puff {
                    position: fixed;
                    border-radius: 50%;
                    background: radial-gradient(circle, rgba(235, 240, 248, 0.78) 0%, rgba(175, 184, 200, 0.36) 55%, rgba(140, 148, 165, 0) 75%);
                    pointer-events: none;
                    z-index: 10010;
                    animation: tpStampSmokePuff 0.36s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
                @keyframes tpCrtShutdown {
                    0%   { transform: scale(1, 1); filter: brightness(1) contrast(1); opacity: 1; }
                    18%  { transform: scale(1.008, 0.992) translate(-2px, 0); filter: brightness(1.4) contrast(1.4) hue-rotate(30deg); opacity: 1; }
                    32%  { transform: scale(0.995, 1.005) translate(2px, 0); filter: brightness(0.65) contrast(1.6); opacity: 1; }
                    52%  { transform: scale(1.03, 0.014); filter: brightness(2.8) saturate(0); opacity: 1; }
                    78%  { transform: scale(0.18, 0.005); filter: brightness(3.5) saturate(0); opacity: 0.95; }
                    100% { transform: scale(0, 0); filter: brightness(0); opacity: 0; }
                }
                .tp-crt-poweroff {
                    animation: tpCrtShutdown 0.44s cubic-bezier(0.23, 1, 0.32, 1) forwards !important;
                    pointer-events: none !important;
                }
                @keyframes tpLcdPowerDrop {
                    0%   { transform: skewX(0deg); filter: brightness(1); opacity: 1; }
                    25%  { transform: skewX(-12deg) translateX(-2px); filter: brightness(1.8); color: #ff6b6b; opacity: 1; }
                    55%  { transform: skewX(8deg) translateX(2px); filter: brightness(0.45); opacity: 0.7; }
                    100% { transform: scaleY(0.05); filter: brightness(0); opacity: 0; }
                }
                .tp-lcd-poweroff {
                    animation: tpLcdPowerDrop 0.24s steps(4) forwards !important;
                }

            `;
            document.head.appendChild(style);
            if (!window.__tpBtnInnerDelegated) {
                window.__tpBtnInnerDelegated = true;
                document.addEventListener('pointerover', e => {
                    const btn = e.target?.closest?.('button.tp-btn');
                    if (!btn || btn.disabled) return;
                    if (!btn.querySelector(':scope > .tp-btn-inner')) {
                        const wrap = document.createElement('span');
                        wrap.className = 'tp-btn-inner';
                        while (btn.firstChild) wrap.appendChild(btn.firstChild);
                        btn.appendChild(wrap);
                    }
                }, true);
            }
        }

        function el(tag, props = {}, styles = {}, children = []) {
            const node = document.createElement(tag);
            for (const [k, v] of Object.entries(props)) {
                if (k === 'className') node.className = v;
                else if (k === 'text') node.textContent = v;
                else if (k.startsWith('data-')) node.setAttribute(k, v);
                else node[k] = v;
            }
            Object.assign(node.style, styles);
            children.forEach(c => {
                if (typeof c === 'string') node.appendChild(document.createTextNode(c));
                else if (c) node.appendChild(c);
            });
            return node;
        }

        function setSafeBgUrl(element, url) {
            if (!url) {
                element.style.backgroundImage = 'none';
                return;
            }
            const safeUrl = url.replace(/"/g, '\\"');
            element.style.backgroundImage = `url("${safeUrl}")`;
        }

        function createSubDialog({ title, titleColor = '#fff', borderColor = '#555', width = '460px', closeOnBackdrop = true, onClose = null, headerRight = null, floatingWindow = false, minWidth = 360, minHeight = 240, onBoundsChange = null }) {
            const backdrop = el('div', { 'data-tp-submodal': 'true' }, {
                position: 'fixed',
                inset: '0',
                backgroundColor: 'rgba(0, 0, 0, 0.74)',
                zIndex: '10001',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
            });

            const dialog = el('div', {}, {
                backgroundColor: '#16181f',
                backgroundImage: 'linear-gradient(180deg, #13151b 0%, #191c24 100%)',
                border: `2px solid ${borderColor}`,
                borderRadius: '9px',
                padding: '13px 16px 15px 16px',
                width,
                maxWidth: '92vw',
                maxHeight: '85vh',
                boxSizing: 'border-box',
                boxShadow: [
                    '0 22px 52px rgba(0, 0, 0, 0.92)',
                    'inset 0 6px 14px rgba(0, 0, 0, 0.85)',
                    'inset 0 -6px 14px rgba(0, 0, 0, 0.85)'
                ].join(', '),
                display: 'flex',
                flexDirection: 'column',
                gap: '11px',
                color: '#eee'
            });

            const header = el('div', { className: 'tp-metal-grain' }, {
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#373c49',
                backgroundImage: 'linear-gradient(170deg, #474d5e 0%, #373c49 55%, #2b2f3b 100%)',
                borderTop: '1px solid #9aa3ba',
                borderLeft: '1px solid #828ba3',
                borderRight: '1px solid #181a21',
                borderBottom: '2px solid #0e1015',
                borderRadius: '8px 8px 5px 5px',
                boxShadow: [
                    '0 6px 14px rgba(0, 0, 0, 0.85)',
                    '0 2px 4px rgba(0, 0, 0, 0.95)',
                    'inset 0 1px 0 rgba(255, 255, 255, 0.28)',
                    'inset 1px 0 0 rgba(255, 255, 255, 0.14)'
                ].join(', '),
                padding: '10px 16px 9px 16px',
                margin: '-15px -18px 0 -18px',
                position: 'relative',
                zIndex: '3',
                userSelect: floatingWindow ? 'none' : 'auto',
                cursor: floatingWindow ? 'grab' : 'default'
            });

            const titleEl = el('strong', { text: title }, {
                fontSize: '15px', color: titleColor, margin: '0', lineHeight: '1.2'
            });
            header.appendChild(titleEl);
            if (headerRight) header.appendChild(headerRight);

            if (floatingWindow) {
                const pinToFixed = () => {
                    if (dialog.style.position === 'fixed') return;
                    const r = dialog.getBoundingClientRect();
                    const nextH = Math.max(minHeight, Math.round(r.height));
                    Object.assign(dialog.style, {
                        position: 'fixed',
                        left: `${Math.round(r.left)}px`,
                        top: `${Math.round(Math.max(8, (window.innerHeight - nextH) / 2))}px`,
                        width: `${Math.round(r.width)}px`,
                        height: `${nextH}px`,
                        maxWidth: '96vw',
                        maxHeight: '92vh',
                        margin: '0'
                    });
                };

                const emitBounds = () => {
                    if (!onBoundsChange) return;
                    const r = dialog.getBoundingClientRect();
                    onBoundsChange({ left: Math.round(r.left), top: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
                };

                let dragInfo = null;
                header.addEventListener('pointerdown', e => {
                    if (e.button !== 0 || e.target.closest('button, input, select')) return;
                    e.preventDefault();
                    pinToFixed();
                    const r = dialog.getBoundingClientRect();
                    dragInfo = { startX: e.clientX, startY: e.clientY, origL: r.left, origT: r.top, w: r.width, h: r.height };
                    header.style.cursor = 'grabbing';
                    header.setPointerCapture(e.pointerId);
                });
                header.addEventListener('pointermove', e => {
                    if (!dragInfo) return;
                    const maxL = Math.max(8, window.innerWidth - dragInfo.w - 8);
                    const maxT = Math.max(8, window.innerHeight - dragInfo.h - 8);
                    dialog.style.left = `${Math.max(8, Math.min(maxL, Math.round(dragInfo.origL + (e.clientX - dragInfo.startX))))}px`;
                    dialog.style.top = `${Math.max(8, Math.min(maxT, Math.round(dragInfo.origT + (e.clientY - dragInfo.startY))))}px`;
                });
                const endDrag = e => {
                    if (!dragInfo) return;
                    if (e?.pointerId !== undefined && header.hasPointerCapture?.(e.pointerId)) header.releasePointerCapture(e.pointerId);
                    dragInfo = null;
                    header.style.cursor = 'grab';
                    emitBounds();
                };
                header.addEventListener('pointerup', endDrag);
                header.addEventListener('pointercancel', endDrag);

                const handles = [
                    { dir: 'n',  cursor: 'ns-resize',   st: { top: '-4px', left: '8px', right: '8px', height: '8px' } },
                    { dir: 's',  cursor: 'ns-resize',   st: { bottom: '-4px', left: '8px', right: '8px', height: '8px' } },
                    { dir: 'w',  cursor: 'ew-resize',   st: { left: '-4px', top: '8px', bottom: '8px', width: '8px' } },
                    { dir: 'e',  cursor: 'ew-resize',   st: { right: '-4px', top: '8px', bottom: '8px', width: '8px' } },
                    { dir: 'nw', cursor: 'nwse-resize', st: { top: '-5px', left: '-5px', width: '12px', height: '12px' } },
                    { dir: 'ne', cursor: 'nesw-resize', st: { top: '-5px', right: '-5px', width: '12px', height: '12px' } },
                    { dir: 'sw', cursor: 'nesw-resize', st: { bottom: '-5px', left: '-5px', width: '12px', height: '12px' } },
                    { dir: 'se', cursor: 'nwse-resize', st: { bottom: '-5px', right: '-5px', width: '12px', height: '12px' } }
                ];

                handles.forEach(({ dir, cursor, st }) => {
                    const isSe = dir === 'se';
                    const hNode = el('div', { title: isSe ? 'Drag to resize window' : '' }, {
                        position: 'absolute', cursor, zIndex: '10',
                        ...(isSe ? { width: '16px', height: '16px', bottom: '1px', right: '1px' } : st)
                    }, isSe ? [
                        el('div', {}, {
                            position: 'absolute',
                            right: '3px',
                            bottom: '3px',
                            width: '9px',
                            height: '9px',
                            borderBottomRightRadius: '4px',
                            background: 'repeating-linear-gradient(-45deg, transparent 0px, transparent 2px, rgba(212, 175, 55, 0.75) 2px, rgba(212, 175, 55, 0.75) 3.5px)',
                            pointerEvents: 'none'
                        })
                    ] : []);
                    let resInfo = null;
                    hNode.addEventListener('pointerdown', e => {
                        if (e.button !== 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        pinToFixed();
                        const r = dialog.getBoundingClientRect();
                        resInfo = { startX: e.clientX, startY: e.clientY, origL: r.left, origT: r.top, origW: r.width, origH: r.height };
                        hNode.setPointerCapture(e.pointerId);
                    });
                    hNode.addEventListener('pointermove', e => {
                        if (!resInfo) return;
                        const dx = e.clientX - resInfo.startX;
                        const dy = e.clientY - resInfo.startY;
                        let { origL: l, origT: t, origW: w, origH: h } = resInfo;

                        if (dir.includes('e')) w = Math.max(minWidth, Math.min(window.innerWidth - l - 8, w + dx));
                        if (dir.includes('s')) h = Math.max(minHeight, Math.min(window.innerHeight - t - 8, h + dy));
                        if (dir.includes('w')) {
                            const nextW = Math.max(minWidth, Math.min(resInfo.origL + resInfo.origW - 8, w - dx));
                            l = resInfo.origL + (resInfo.origW - nextW);
                            w = nextW;
                        }
                        if (dir.includes('n')) {
                            const nextH = Math.max(minHeight, Math.min(resInfo.origT + resInfo.origH - 8, h - dy));
                            t = resInfo.origT + (resInfo.origH - nextH);
                            h = nextH;
                        }

                        dialog.style.left = `${Math.round(l)}px`;
                        dialog.style.top = `${Math.round(t)}px`;
                        dialog.style.width = `${Math.round(w)}px`;
                        dialog.style.height = `${Math.round(h)}px`;
                    });
                    const endRes = e => {
                        if (!resInfo) return;
                        if (e?.pointerId !== undefined && hNode.hasPointerCapture?.(e.pointerId)) hNode.releasePointerCapture(e.pointerId);
                        resInfo = null;
                        emitBounds();
                    };
                    hNode.addEventListener('pointerup', endRes);
                    hNode.addEventListener('pointercancel', endRes);
                    dialog.appendChild(hNode);
                });
            }

            function close(reason = 'dismiss') {
                if (!backdrop.isConnected) return;
                backdrop.remove();
                if (onClose) onClose(reason);
            }

            backdrop._tpClose = close;
            backdrop.addEventListener('mousedown', e => e.stopPropagation());
            backdrop.addEventListener('mousemove', e => e.stopPropagation());
            backdrop.addEventListener('contextmenu', e => {
                if (!e.target.closest('input, textarea')) e.preventDefault();
            });

            if (closeOnBackdrop) {
                let pointerDownOnBackdrop = false;
                backdrop.addEventListener('pointerdown', e => {
                    pointerDownOnBackdrop = (e.target === backdrop);
                });
                backdrop.addEventListener('click', e => {
                    if (pointerDownOnBackdrop && e.target === backdrop) close('backdrop');
                    pointerDownOnBackdrop = false;
                });
            }

            dialog.appendChild(header);
            backdrop.appendChild(dialog);
            document.body.appendChild(backdrop);
            const activeLoupe = document.querySelector('body > div[style*="z-index: 10002"]');
            if (activeLoupe) {
                activeLoupe.style.display = 'none';
                activeLoupe.style.left = '-9999px';
            }

            return { backdrop, dialog, header, close };
        }

        function triggerDownloadBlob(blob, filename) {
            const url = URL.createObjectURL(blob);
            const link = el('a', { download: filename, href: url }, { display: 'none' });
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
        }

        async function copyCanvasToClipboard(canvas, statusEl, successText, failSuffix = '') {
            try {
                const blob = await CanvasEngine.canvasToBlob(canvas);
                if (!blob) {
                    statusEl.textContent = `Blocked by image host${failSuffix}`;
                    statusEl.style.color = '#f0ad4e';
                    return;
                }
                if (navigator.clipboard && window.ClipboardItem) {
                    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                    statusEl.textContent = successText;
                    statusEl.style.color = '#8ce68c';
                } else {
                    statusEl.textContent = `Clipboard unavailable${failSuffix}`;
                    statusEl.style.color = '#f0ad4e';
                }
            } catch (_) {
                statusEl.textContent = `Copy failed${failSuffix}`;
                statusEl.style.color = '#f0ad4e';
            }
        }

        function makePasteableInput(inputEl, { onPasted = null, validate = null } = {}) {
            const origBorder = inputEl.style.borderColor || '#555';
            const wrap = el('div', {}, {
                display: 'flex',
                alignItems: 'center',
                flex: inputEl.style.flex || '1',
                width: inputEl.style.width || 'auto',
                minWidth: '0',
                backgroundColor: '#151515',
                border: `1px solid ${origBorder}`,
                borderRadius: '4px',
                boxSizing: 'border-box',
                overflow: 'hidden'
            });

            Object.assign(inputEl.style, {
                flex: '1',
                minWidth: '0',
                width: '100%',
                border: 'none',
                borderRadius: '0',
                backgroundColor: 'transparent',
                outline: 'none'
            });

            const pasteBtn = el('button', {
                type: 'button',
                text: '📋',
                title: 'Paste from clipboard'
            }, {
                background: 'transparent',
                border: 'none',
                borderLeft: '1px solid #2b2e36',
                color: '#9aa2b8',
                fontSize: '11px',
                lineHeight: '1',
                padding: '4px 6px',
                cursor: 'pointer',
                flexShrink: '0'
            });

            pasteBtn.addEventListener('mouseenter', () => { pasteBtn.style.color = '#ffd700'; });
            pasteBtn.addEventListener('mouseleave', () => { pasteBtn.style.color = '#9aa2b8'; });
            pasteBtn.addEventListener('click', async e => {
                e.preventDefault();
                e.stopPropagation();
                try {
                    const clipText = await navigator.clipboard.readText();
                    const trimmed = (clipText || '').trim();
                    if (trimmed) {
                        if (validate && !validate(trimmed)) {
                            pasteBtn.textContent = '!';
                            pasteBtn.style.color = '#ff8080';
                            setTimeout(() => { pasteBtn.textContent = '📋'; pasteBtn.style.color = '#9aa2b8'; }, 1400);
                            return;
                        }
                        inputEl.value = trimmed;
                        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
                        if (onPasted) onPasted(inputEl.value);
                        pasteBtn.textContent = '✓';
                        pasteBtn.style.color = '#8ce68c';
                        setTimeout(() => { pasteBtn.textContent = '📋'; pasteBtn.style.color = '#9aa2b8'; }, 1100);
                        return;
                    }
                } catch (_) {}
                inputEl.focus();
                inputEl.select();
                pasteBtn.textContent = 'Ctrl+V';
                pasteBtn.style.color = '#ffd166';
                setTimeout(() => { pasteBtn.textContent = '📋'; pasteBtn.style.color = '#9aa2b8'; }, 1400);
            });

            inputEl.addEventListener('focus', () => { wrap.style.borderColor = '#8ecae6'; });
            inputEl.addEventListener('blur', () => { wrap.style.borderColor = inputEl.style.borderColor || origBorder; });
            wrap.addEventListener('click', e => e.stopPropagation());

            wrap.append(inputEl, pasteBtn);
            return {
                wrap,
                setBorderColor(color) {
                    inputEl.style.borderColor = color;
                    if (document.activeElement !== inputEl) wrap.style.borderColor = color;
                }
            };
        }

        function applyPrimaryToolKeycap(btn, { theme = 'green', state = 'idle' } = {}) {
            const palettes = {
                green: {
                    idle: {
                        bg: '#236328',
                        bgImg: 'linear-gradient(155deg, #2f7d35 0%, #1b4f1f 100%)',
                        top: '#72cf78', left: '#5eb864', right: '#123615', bottom: '#0c260e',
                        color: '#d8fadc', textShadow: '0 1px 2px rgba(3, 24, 5, 0.92)', boxShadow: ''
                    },
                    active: {
                        bg: '#122915',
                        bgImg: 'radial-gradient(circle at 56% 52%, rgba(126, 242, 138, 0.62) 0%, rgba(44, 168, 62, 0.34) 52%, rgba(12, 26, 15, 0.98) 100%)',
                        top: '#132b16', left: '#132b16', right: '#5cc466', bottom: '#5cc466',
                        color: '#b8ffbf', textShadow: '0 0 8px rgba(105, 240, 122, 0.95)',
                        boxShadow: 'inset 3px 3px 6px rgba(0, 0, 0, 0.92), inset 0 0 10px rgba(105, 240, 122, 0.45), 0 0 11px 1px rgba(105, 240, 122, 0.36)'
                    }
                },
                cyan: {
                    idle: {
                        bg: '#155a73',
                        bgImg: 'linear-gradient(155deg, #1d7494 0%, #104559 100%)',
                        top: '#66d4f7', left: '#52bcd9', right: '#0b2e3b', bottom: '#072029',
                        color: '#d6f7ff', textShadow: '0 1px 2px rgba(3, 22, 30, 0.92)', boxShadow: ''
                    },
                    armed: {
                        bg: '#0e2833',
                        bgImg: 'radial-gradient(circle at 56% 52%, rgba(0, 229, 255, 0.62) 0%, rgba(0, 155, 195, 0.34) 52%, rgba(10, 26, 34, 0.98) 100%)',
                        top: '#0e2933', left: '#0e2933', right: '#48c6e0', bottom: '#48c6e0',
                        color: '#b5f8ff', textShadow: '0 0 8px rgba(0, 229, 255, 0.95)',
                        boxShadow: 'inset 3px 3px 6px rgba(0, 0, 0, 0.92), inset 0 0 10px rgba(0, 229, 255, 0.45), 0 0 11px 1px rgba(0, 229, 255, 0.36)'
                    },
                    active: {
                        bg: '#0e2c38',
                        bgImg: 'radial-gradient(circle at 56% 52%, rgba(128, 246, 255, 0.72) 0%, rgba(0, 180, 220, 0.42) 54%, rgba(10, 28, 36, 0.98) 100%)',
                        top: '#0f2d38', left: '#0f2d38', right: '#66def5', bottom: '#66def5',
                        color: '#e0fcff', textShadow: '0 0 10px rgba(0, 229, 255, 1)',
                        boxShadow: 'inset 3px 3px 6px rgba(0, 0, 0, 0.9), inset 0 0 12px rgba(0, 229, 255, 0.58), 0 0 14px 2px rgba(0, 229, 255, 0.46)'
                    }
                }
            };
            const p = palettes[theme]?.[state] || palettes[theme]?.idle;
            if (!p) return;
            const latched = state !== 'idle';
            btn.classList.toggle('tp-btn-latched', latched);
            btn.style.borderColor = '';
            btn.style.borderTopColor = p.top;
            btn.style.borderLeftColor = p.left;
            btn.style.borderRightColor = p.right;
            btn.style.borderBottomColor = p.bottom;
            btn.style.color = p.color;
            btn.style.textShadow = p.textShadow;
            btn.style.backgroundColor = p.bg;
            btn.style.backgroundImage = p.bgImg;
            btn.style.boxShadow = p.boxShadow;
        }

        return { injectStyles, el, setSafeBgUrl, createSubDialog, triggerDownloadBlob, copyCanvasToClipboard, makePasteableInput, applyPrimaryToolKeycap };
    })();

    // =========================================================================
    // 11. DIALOGS & PICKERS
    // =========================================================================
    const Dialogs = (() => {
        const { el, setSafeBgUrl, createSubDialog, triggerDownloadBlob } = UIHelpers;

        function getResetCategoryStatus() {
            let walls = false, elements = false;
            const pb = State.presetBaseline;
            const matchesPresetCell = key => {
                const expected = pb.cells[key];
                const actual = State.cellAssignments[key];
                if (expected === '@recolor' || State.isCellCustom(expected)) {
                    if (!State.isCellCustom(actual)) return false;
                    return JSON.stringify(State.recolorMeta['cell:' + key] || null) === JSON.stringify(pb.recolorMeta?.['cell:' + key] || null);
                }
                return actual === expected;
            };
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const key = `${x},${y}`;
                    const isDiff = pb ? !matchesPresetCell(key) : (State.cellAssignments[key] !== State.basePackIndex);
                    if (isDiff) {
                        if (x < 12) walls = true;
                        else elements = true;
                    }
                }
            }
            const isExtraDiffFromBaseline = file => {
                if (!pb) return State.isExtraModified(file);
                const expected = file in pb.extras ? pb.extras[file] : null;
                const actual = State.extraAssignments[file] ?? null;
                if (expected === '@recolor' || State.isLocalDataUrl(expected)) {
                    if (!State.isLocalDataUrl(actual)) return false;
                    return JSON.stringify(State.recolorMeta['extra:' + file] || null) === JSON.stringify(pb.recolorMeta?.['extra:' + file] || null);
                }
                return actual !== expected;
            };
            const portals_boosts = Config.ANIMATED_GROUPS.some(g => g.items.some(it => isExtraDiffFromBaseline(it.file)));
            const splats_vortex = Config.STATIC_EXTRAS.some(it => isExtraDiffFromBaseline(it.file));
            return { walls, elements, portals_boosts, splats_vortex };
        }

        function openResetDialog(onApplied) {
            const status = getResetCategoryStatus();
            const hasAnyMod = Object.values(status).some(Boolean);

            const selToggleLink = el('button', { className: 'tp-btn', text: 'Select None' }, {
                height: '22px', minWidth: '82px', textAlign: 'center', boxSizing: 'border-box',
                padding: '0 8px', fontSize: '11px', lineHeight: '1', color: '#8ecae6', outline: 'none'
            });
            const selModLink = el('button', { className: 'tp-btn', text: 'Modified Only', disabled: !hasAnyMod }, {
                height: '22px', boxSizing: 'border-box', padding: '0 8px', fontSize: '11px', lineHeight: '1',
                color: hasAnyMod ? '#8ce68c' : '#777', outline: 'none'
            });
            const quickActions = el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [selToggleLink, selModLink]);

            let { dialog, close } = createSubDialog({
                title: `Reset to ${State.activeBaselineName}`,
                borderColor: '#b83232',
                width: '440px',
                headerRight: quickActions
            });

            let savedPrefs = null;
            try {
                const raw = localStorage.getItem(Config.RESET_PREFS_KEY);
                if (raw) savedPrefs = JSON.parse(raw);
            } catch (_) {}

            const basePack = State.basePack;
            const isCustomBase = basePack.slug === Config.CUSTOM_SLUG;
            const describeFallback = items => {
                if (isCustomBase) return '';
                const allIn = items.every(it => basePack.extras?.[it.file]);
                const someIn = items.some(it => basePack.extras?.[it.file]);
                if (allIn) return '';
                return someIn ? ` → ${basePack.name} / Default (TagPro Vanilla)` : ' → Default (TagPro Vanilla)';
            };

            const categories = [
                { id: 'walls', label: 'Walls', desc: 'Cols 1–12 in tiles.png', modified: status.walls },
                { id: 'elements', label: 'Map Elements', desc: 'Cols 13–16 in tiles.png', modified: status.elements },
                { id: 'portals_boosts', label: 'Portals/Boosts', desc: `portal & speedpad sheets${describeFallback(Config.ANIMATED_GROUPS.flatMap(g => g.items))}`, modified: status.portals_boosts },
                { id: 'splats_vortex', label: 'Splats/Gravity Well', desc: `splats.png & gravitywell.png${describeFallback(Config.STATIC_EXTRAS)}`, modified: status.splats_vortex }
            ];

            const listContainer = el('div', {}, {
                display: 'flex', flexDirection: 'column', borderRadius: '6px', overflow: 'hidden', border: '1px solid #333'
            });
            const checkboxes = categories.map((cat, idx) => {
                const isDisabled = !cat.modified;
                const defaultChecked = !isDisabled && (savedPrefs ? Boolean(savedPrefs[cat.id]) : true);

                const cb = el('input', {
                    type: 'checkbox',
                    checked: defaultChecked,
                    disabled: isDisabled
                }, {
                    accentColor: '#b83232',
                    cursor: isDisabled ? 'not-allowed' : 'pointer'
                });
                const textCol = el('div', {}, {}, [
                    el('div', { text: cat.label }, { fontSize: '13px', fontWeight: '600' }),
                    el('div', { text: cat.desc }, { fontSize: '11px', color: '#888' })
                ]);
                const row = el('label', {}, {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                    backgroundColor: '#181818',
                    borderTop: idx > 0 ? '1px solid #2b2e36' : 'none',
                    padding: '8px 10px',
                    opacity: isDisabled ? '0.45' : '1',
                    cursor: isDisabled ? 'not-allowed' : 'pointer'
                }, [
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [cb, textCol]),
                    cat.modified ? el('span', { className: 'tp-badge-mod', text: 'Modified' }) : null
                ]);
                listContainer.appendChild(row);
                return { cb, cat };
            });

            const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
            cancelBtn.addEventListener('click', () => close('cancel'));

            const confirmBtn = el('button', { className: 'tp-btn tp-btn-danger' });
            const syncControls = () => {
                const activeBoxes = checkboxes.filter(item => !item.cb.disabled);
                const checkedCount = activeBoxes.filter(item => item.cb.checked).length;
                const allActiveChecked = activeBoxes.length > 0 && checkedCount === activeBoxes.length;

                selToggleLink.textContent = allActiveChecked ? 'Select None' : 'Select All';
                selModLink.disabled = !hasAnyMod || allActiveChecked;
                selModLink.style.color = !selModLink.disabled ? '#8ce68c' : '#777';
                confirmBtn.disabled = checkedCount === 0;
                confirmBtn.textContent = checkedCount > 0 ? `Reset Selected (${checkedCount})` : 'Reset Selected';
            };

            checkboxes.forEach(({ cb }) => cb.addEventListener('change', syncControls));
            selToggleLink.addEventListener('click', () => {
                const activeBoxes = checkboxes.filter(item => !item.cb.disabled);
                const allActiveChecked = activeBoxes.length > 0 && activeBoxes.every(item => item.cb.checked);
                activeBoxes.forEach(item => { item.cb.checked = !allActiveChecked; });
                syncControls();
            });
            selModLink.addEventListener('click', () => {
                checkboxes.forEach(x => { x.cb.checked = Boolean(x.cat.modified); });
                syncControls();
            });

            confirmBtn.addEventListener('click', async () => {
                const chosen = new Set(checkboxes.filter(x => x.cb.checked).map(x => x.cat.id));
                if (!chosen.size) return;

                const prefs = {};
                checkboxes.forEach(x => { prefs[x.cat.id] = x.cb.checked; });
                try { localStorage.setItem(Config.RESET_PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}

                const pb = State.presetBaseline;
                const extraItemsToBake = [];
                const resetExtraItem = it => {
                    if (pb) {
                        const meta = pb.recolorMeta?.['extra:' + it.file];
                        const rawVal = it.file in pb.extras ? pb.extras[it.file] : null;
                        if (rawVal === '@recolor' && meta) {
                            extraItemsToBake.push({
                                file: it.file,
                                source: meta.source,
                                activeParams: meta.activeParams || meta.params || {},
                                cooldownParams: meta.cooldownParams || meta.params || {}
                            });
                        } else {
                            State.extraAssignments[it.file] = rawVal === '@recolor' ? null : rawVal;
                        }
                        if (meta) State.recolorMeta['extra:' + it.file] = JSON.parse(JSON.stringify(meta));
                        else State.clearExtraRecolor(it.file);
                    } else if (State.basePack?.slug === Config.CUSTOM_SLUG) {
                        State.extraAssignments[it.file] = it.file in State.customBaselineExtras ? State.customBaselineExtras[it.file] : null;
                        State.clearExtraRecolor(it.file);
                    } else {
                        State.extraAssignments[it.file] = State.basePack?.extras?.[it.file] ? State.basePackIndex : null;
                        State.clearExtraRecolor(it.file);
                    }
                };

                const cellItemsToBake = [];
                const neededPackIdxs = new Set();
                const resetCellRange = (xStart, xEnd) => {
                    for (let y = 0; y < Config.ROWS; y++) {
                        for (let x = xStart; x < xEnd; x++) {
                            const key = x + ',' + y;
                            if (pb) {
                                const meta = pb.recolorMeta?.['cell:' + key];
                                const rawVal = pb.cells[key];
                                if (rawVal === '@recolor' && meta) {
                                    cellItemsToBake.push({ x, y, source: meta.source, params: meta.params || {} });
                                } else {
                                    const fallbackVal = (rawVal === '@recolor' || rawVal === undefined || rawVal === null || (typeof rawVal === 'number' && !State.packs[rawVal]))
                                    ? State.basePackIndex
                                    : rawVal;
                                    State.cellAssignments[key] = fallbackVal;
                                    if (typeof fallbackVal === 'number') neededPackIdxs.add(fallbackVal);
                                }
                                if (meta) State.recolorMeta['cell:' + key] = JSON.parse(JSON.stringify(meta));
                                else State.clearCellRecolor(x, y);
                            } else {
                                State.cellAssignments[key] = State.basePackIndex;
                                neededPackIdxs.add(State.basePackIndex);
                                State.clearCellRecolor(x, y);
                            }
                        }
                    }
                };

                if (chosen.has('walls')) resetCellRange(0, 12);
                if (chosen.has('elements')) resetCellRange(12, Config.COLS);
                if (chosen.has('portals_boosts')) Config.ANIMATED_GROUPS.forEach(g => g.items.forEach(resetExtraItem));
                if (chosen.has('splats_vortex')) Config.STATIC_EXTRAS.forEach(resetExtraItem);

                if (neededPackIdxs.size > 0) {
                    await Promise.all(Array.from(neededPackIdxs).map(idx => ImageLoader.loadPackImage(State.packs[idx])));
                }

                if (cellItemsToBake.length > 0 || extraItemsToBake.length > 0) {
                    const { bakedCells, bakedExtras } = await CanvasEngine.bakeRecoloredAssets({
                        cellItems: cellItemsToBake,
                        extraItems: extraItemsToBake
                    });
                    bakedCells.forEach(({ x, y, dataUrl }) => {
                        State.cellAssignments[x + ',' + y] = dataUrl;
                    });
                    bakedExtras.forEach(({ file, dataUrl }) => {
                        State.extraAssignments[file] = dataUrl;
                    });
                }

                close('confirm');
                onApplied();
            });

            const onResetKeyDown = e => {
                if (e.key === 'Enter' && !confirmBtn.disabled && document.activeElement?.tagName !== 'BUTTON') {
                    e.preventDefault();
                    confirmBtn.click();
                }
            };
            window.addEventListener('keydown', onResetKeyDown);
            const origClose = close;
            close = reason => {
                window.removeEventListener('keydown', onResetKeyDown);
                origClose(reason);
            };

            syncControls();
            dialog.append(listContainer, el('div', {}, { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }, [cancelBtn, confirmBtn]));
        }

        async function getCanvasHashFromImage(img) {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth || img.width;
            c.height = img.naturalHeight || img.height;
            c.getContext('2d').drawImage(img, 0, 0);
            return Storage.computeCanvasHash(c);
        }

        async function gatherExportableEntries() {
            const basePack = State.basePack;
            const tilesIsLocal = basePack.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(basePack.url);
            const hasCustomOrMixedCells = Object.values(State.cellAssignments).some(v => v !== State.basePackIndex || State.isCellCustom(v));
            const tilesNeedsHost = State.isTilesModified() || tilesIsLocal || hasCustomOrMixedCells;
            const tilesHash = tilesNeedsHost ? await Storage.computeCanvasHash(CanvasEngine.compositeCanvas) : null;
            let cachedTilesUrl = tilesHash ? Storage.getCachedUrlForHash(tilesHash) : null;
            if (!cachedTilesUrl && tilesNeedsHost && State.presetBaseline?.name && !Dialogs.getResetCategoryStatus().walls && !Dialogs.getResetCategoryStatus().elements) {
                const matchedPreset = Storage.getPresets().find(p => !p.sampleId && p.name === State.presetBaseline.name && p.customTilesUrl && !State.isLocalDataUrl(p.customTilesUrl));
                if (matchedPreset) {
                    cachedTilesUrl = matchedPreset.customTilesUrl;
                    if (tilesHash) Storage.saveCachedUrlForHash(tilesHash, cachedTilesUrl);
                }
            }
            const defaultTilesUrl = (basePack.slug === Config.CUSTOM_SLUG && !tilesIsLocal)
            ? basePack.url
            : `/textures/${basePack.slug === Config.CUSTOM_SLUG ? 'classic' : basePack.slug}/tiles.png`;

            const list = [{
                filename: 'tiles.png',
                formLabel: 'Tiles',
                sourceName: tilesNeedsHost ? 'Custom Mix' : basePack.name,
                modified: tilesNeedsHost,
                needsUpload: tilesNeedsHost && !cachedTilesUrl,
                hasUrlBox: tilesNeedsHost,
                hash: tilesHash,
                resolvedUrl: cachedTilesUrl || (tilesNeedsHost ? '' : defaultTilesUrl),
                fallbackUrl: defaultTilesUrl,
                getBlob: (() => { let p = null; return () => p || (p = CanvasEngine.canvasToBlob(CanvasEngine.compositeCanvas)); })(),
                getCanvas: async () => CanvasEngine.compositeCanvas
            }];

            for (const item of Config.ALL_EXTRA_ITEMS) {
                const rawVal = State.extraAssignments[item.file] ?? null;
                const isLocal = State.isLocalDataUrl(rawVal);
                const resolved = await ImageLoader.resolveExtraAssignment(item.file);
                const img = resolved.img || await ImageLoader.loadExternalCORS(`/images/${item.file}`);
                if (!img) continue;

                const hash = isLocal ? await getCanvasHashFromImage(img) : null;
                const cachedExtraUrl = hash ? Storage.getCachedUrlForHash(hash) : null;
                let autoUrl = '';
                if (!isLocal && rawVal !== null) {
                    autoUrl = State.isCustomUrlAssignment(rawVal)
                        ? rawVal
                    : (img.src.startsWith(window.location.origin) ? new URL(img.src).pathname : img.src);
                }

                list.push({
                    filename: item.file,
                    formLabel: item.formLabel,
                    sourceName: resolved.sourceName,
                    modified: State.isExtraModified(item.file),
                    needsUpload: isLocal && !cachedExtraUrl,
                    hasUrlBox: isLocal,
                    hash,
                    resolvedUrl: cachedExtraUrl || autoUrl,
                    fallbackUrl: '',
                    getBlob: () => CanvasEngine.imageToBlob(img),
                    getCanvas: async () => {
                        const c = document.createElement('canvas');
                        c.width = img.naturalWidth;
                        c.height = img.naturalHeight;
                        c.getContext('2d').drawImage(img, 0, 0);
                        return c;
                    }
                });
            }
            return list;
        }

        async function executeDownload(selectedEntries, asZip, statusBtn) {
            if (!selectedEntries.length) return;
            const origText = statusBtn ? statusBtn.textContent : '';
            if (statusBtn) statusBtn.disabled = true;

            const showBlockedAlert = filename => {
                alert(`Unable to export "${filename}" because the image host blocked direct editing. Try re-uploading the image directly to Imgur and pasting the direct i.imgur.com link.`);
            };

            try {
                if (asZip && selectedEntries.length > 1) {
                    if (statusBtn) statusBtn.textContent = 'Zipping...';
                    const files = [];
                    for (const entry of selectedEntries) {
                        const blob = await entry.getBlob();
                        if (!blob) { showBlockedAlert(entry.filename); return; }
                        files.push({ filename: entry.filename, blob });
                    }
                    const zipBlob = await ZipBuilder.build(files);
                    const baseSlug = State.basePack.slug === Config.CUSTOM_SLUG ? 'custom-pack' : State.basePack.slug;
                    triggerDownloadBlob(zipBlob, `tagpro-${baseSlug}-custom.zip`);
                } else {
                    for (let i = 0; i < selectedEntries.length; i++) {
                        if (statusBtn) {
                            statusBtn.textContent = selectedEntries.length > 1
                                ? `Downloading (${i + 1}/${selectedEntries.length})...`
                                : 'Downloading...';
                        }
                        const blob = await selectedEntries[i].getBlob();
                        if (!blob) { showBlockedAlert(selectedEntries[i].filename); return; }
                        triggerDownloadBlob(blob, selectedEntries[i].filename);
                        if (i < selectedEntries.length - 1) await new Promise(r => setTimeout(r, 250));
                    }
                }
            } finally {
                if (statusBtn) {
                    statusBtn.textContent = origText;
                    statusBtn.disabled = false;
                }
            }
        }

        function openApplyExportDialog(entries, { applyCustomTilesAsset, onAppliedToProfile, autoStartUpload = false }) {
            const stripProto = u => String(u || '').trim().replace(/^https?:\/\//i, '');
            const ensureProto = u => {
                const s = String(u || '').trim();
                if (!s) return '';
                if (/^(https?:\/\/|\/|data:|blob:)/i.test(s)) return s;
                return ['https:/', s].join('/');
            };

            const canAutoUpload = typeof GM_xmlhttpRequest === 'function';
            let showUrlInputs = !canAutoUpload;

            const hasAnyModified = entries.some(e => e.modified);
            const editUrlsSpan = el('span', { text: 'Edit URLs' }, { display: 'inline-block', transition: 'transform 0.08s ease' });
            const editUrlsLink = el('button', { className: 'tp-btn' }, {
                height: '22px', boxSizing: 'border-box', padding: '0 8px', fontSize: '11px', lineHeight: '1', color: '#cbd2e1'
            }, [editUrlsSpan]);
            const selToggleLink = el('button', { className: 'tp-btn', text: 'Select All' }, {
                height: '22px', minWidth: '82px', textAlign: 'center', boxSizing: 'border-box',
                padding: '0 8px', fontSize: '11px', lineHeight: '1', color: '#8ecae6', outline: 'none'
            });
            const selModLink = el('button', { className: 'tp-btn', text: 'Modified Only', disabled: !hasAnyModified }, {
                height: '22px', boxSizing: 'border-box', padding: '0 8px', fontSize: '11px', lineHeight: '1',
                color: hasAnyModified ? '#8ce68c' : '#777', outline: 'none'
            });

            const { dialog, close } = createSubDialog({
                title: 'Apply or Export Texture Pack',
                borderColor: '#3a7bd5',
                width: '528px',
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [
                    editUrlsLink,
                    el('div', {}, { width: '1px', height: '14px', backgroundColor: '#343741', flexShrink: '0' }),
                    selToggleLink,
                    selModLink
                ])
            });

            const byName = new Map(entries.map(e => [e.filename, e]));
            const rowControls = [];
            let uploadAborted = false;

            let copyToastTimer = null;
            const copyToast = el('div', {}, {
                position: 'absolute',
                top: '50px',
                left: '50%',
                transform: 'translateX(-50%) translateY(-4px)',
                backgroundColor: '#122216',
                border: '1px solid #4caf50',
                borderRadius: '5px',
                padding: '5px 12px',
                fontSize: '12px',
                fontWeight: '700',
                color: '#8ce68c',
                boxShadow: '0 6px 18px rgba(0, 0, 0, 0.78)',
                pointerEvents: 'none',
                opacity: '0',
                zIndex: '30',
                transition: 'opacity 0.16s ease, transform 0.16s ease',
                whiteSpace: 'nowrap'
            });
            if (!dialog.style.position || dialog.style.position === 'static') {
                dialog.style.position = 'relative';
            }
            dialog.appendChild(copyToast);

            const showExportCopyToast = filename => {
                if (copyToastTimer) clearTimeout(copyToastTimer);
                copyToast.textContent = `✓ Copied ${filename} to clipboard`;
                copyToast.style.opacity = '1';
                copyToast.style.transform = 'translateX(-50%) translateY(0)';
                copyToastTimer = setTimeout(() => {
                    copyToast.style.opacity = '0';
                    copyToast.style.transform = 'translateX(-50%) translateY(-4px)';
                }, 1800);
            };

            const launchSpriteToCloud = thumbEl => {
                if (!thumbEl || !thumbEl.isConnected) return;
                const r = thumbEl.getBoundingClientRect();
                if (!r.width || !r.height) return;
                const flyer = thumbEl.cloneNode(true);
                const origC = thumbEl.querySelector('canvas');
                const cloneC = flyer.querySelector('canvas');
                if (origC && cloneC) cloneC.getContext('2d')?.drawImage(origC, 0, 0);
                Object.assign(flyer.style, {
                    left: Math.round(r.left) + 'px',
                    top: Math.round(r.top) + 'px',
                    width: Math.round(r.width) + 'px',
                    height: Math.round(r.height) + 'px',
                    margin: '0'
                });
                flyer.className = 'tp-fly-to-cloud';
                document.body.appendChild(flyer);
                setTimeout(() => flyer.remove(), 500);
            };

            const makeCopySvg = () => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                const svg = document.createElementNS(ns, 'svg');
                svg.setAttribute('width', '11');
                svg.setAttribute('height', '11');
                svg.setAttribute('viewBox', '0 0 16 16');
                svg.style.display = 'block';
                svg.innerHTML = '<path fill="currentColor" d="M4 2h7a1 1 0 0 1 1 1v1h1a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm1 1v8h6V3H5zm2 9v1h6V5h-1v7H7z"/>';
                return svg;
            };
            const buildKeycap = (entry, { mode = 'sub', shortLabel = '' } = {}) => {
                const isHero = mode === 'hero';
                const isStatic = mode === 'static';
                const isSplats = entry.filename === 'splats.png';

                const ctrl = {
                    selected: hasAnyModified ? entry.modified : isHero,
                    entry,
                    urlInput: null,
                    urlContainer: null,
                    thumbBox: null,
                    keycapEl: null,
                    syncVisual: null
                };

                const ledDot = el('span', {}, {
                    display: 'inline-block', width: '6px', height: '6px', borderRadius: '50%',
                    border: '1px solid #0b0c10', flexShrink: '0', transition: 'background-color 0.14s ease, box-shadow 0.14s ease'
                });

                const thumbW = isHero ? 352 : (isSplats ? 108 : 36);
                const thumbH = isHero ? 242 : 36;
                const thumbBox = el('div', {
                    className: 'tp-export-specimen',
                    'data-export-specimen': entry.filename
                }, {
                    width: isHero ? '100%' : (thumbW + 'px'),
                    height: thumbH + 'px',
                    borderRadius: '4px',
                    border: '1px solid #353945',
                    backgroundColor: '#121212',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: '0'
                });
                ctrl.thumbBox = thumbBox;

                entry.getCanvas().then(c => {
                    if (!c) return;
                    const is5Frame = c.width === 200 && c.height === 40;
                    if (is5Frame && mode === 'sub') {
                        const dataUrl = c.toDataURL('image/png');
                        const pair = el('div', {}, {
                            display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2px',
                            width: '100%', padding: '2px', boxSizing: 'border-box'
                        });
                        const actDiv = el('div', { className: 'tp-mixer-anim-active' }, { aspectRatio: '1 / 1' });
                        const cdDiv = el('div', { className: 'tp-mixer-anim-inactive' }, { aspectRatio: '1 / 1' });
                        setSafeBgUrl(actDiv, dataUrl);
                        setSafeBgUrl(cdDiv, dataUrl);
                        pair.append(actDiv, cdDiv);
                        thumbBox.style.width = '100%';
                        thumbBox.style.height = 'auto';
                        thumbBox.appendChild(pair);
                        return;
                    }
                    const prev = document.createElement('canvas');
                    if (is5Frame) {
                        prev.width = 40;
                        prev.height = 40;
                        prev.getContext('2d').drawImage(c, 0, 0, 40, 40, 0, 0, 40, 40);
                    } else {
                        prev.width = c.width;
                        prev.height = c.height;
                        const pCtx = prev.getContext('2d');
                        if (isHero) CanvasEngine.drawBackdrop(pCtx, prev.width, prev.height);
                        pCtx.drawImage(c, 0, 0);
                    }
                    Object.assign(prev.style, {
                        width: '100%', height: '100%', objectFit: 'contain', imageRendering: isHero ? 'auto' : 'pixelated', display: 'block'
                    });
                    thumbBox.appendChild(prev);
                });

                const copyBtn = el('button', {
                    className: 'tp-btn',
                    title: 'Copy ' + entry.filename + ' to clipboard'
                }, {
                    padding: '2px 5px', lineHeight: '1', flexShrink: '0', color: '#c8d0e0',
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center'
                }, [makeCopySvg()]);

                const triggerCardCopy = async () => {
                    const c = await entry.getCanvas();
                    await UIHelpers.copyCanvasToClipboard(c, copyBtn, '✓');
                    copyBtn.style.fontSize = '10px';
                    copyBtn.style.fontWeight = '700';
                    if (copyBtn.textContent === '✓') {
                        showExportCopyToast(entry.filename);
                    }
                    setTimeout(() => {
                        copyBtn.innerHTML = '';
                        copyBtn.appendChild(makeCopySvg());
                        copyBtn.style.color = '#c8d0e0';
                    }, 1200);
                };

                copyBtn.addEventListener('click', async e => {
                    e.preventDefault();
                    e.stopPropagation();
                    await triggerCardCopy();
                });

                const hasPendingUpload = () => Boolean(entry.hasUrlBox && !(ctrl.urlInput ? ctrl.urlInput.value.trim() : entry.resolvedUrl));
                const statusBadge = entry.hasUrlBox
                ? el('span', {
                    text: entry.needsUpload ? '⚠ Upload' : '✓ Hosted'
                }, {
                    fontSize: '9.5px', fontWeight: '600', padding: '1px 5px', borderRadius: '3px', whiteSpace: 'nowrap',
                    backgroundColor: entry.needsUpload ? '#362b16' : '#1c3320',
                    color: entry.needsUpload ? '#ffd166' : '#8ce68c',
                    border: '1px solid ' + (entry.needsUpload ? '#8a6d28' : '#3c6e44')
                })
                : (entry.modified ? el('span', { className: 'tp-badge-mod', text: 'Mod' }) : null);

                const shortSource = entry.sourceName.startsWith('Default')
                ? 'Vanilla'
                : (entry.sourceName === 'Recolored' ? 'Tinted' : entry.sourceName);

                let urlInput = null;
                let urlHint = null;
                let urlContainer = null;

                if (entry.hasUrlBox) {
                    urlInput = el('input', {
                        type: 'text',
                        className: 'tp-input',
                        value: stripProto(entry.resolvedUrl || ''),
                        placeholder: 'e.g. catbox.moe or imgur.com'
                    }, {
                        width: '100%', padding: '4px 7px', fontSize: '11px',
                        borderColor: entry.resolvedUrl ? '#5cb85c' : '#8a6d28'
                    });
                    const urlField = UIHelpers.makePasteableInput(urlInput);
                    ctrl.urlInput = urlInput;
                    ctrl.setUrlBorderColor = c => urlField.setBorderColor(c);

                    urlHint = el('div', {}, { fontSize: '10px', color: '#ffd166', display: 'none' });

                    const albumPath = ['imgur.com', 'a', ''].join('/');
                    const galleryPath = ['imgur.com', 'gallery', ''].join('/');
                    const isInvalidHostedUrl = val => {
                        const lower = val.toLowerCase();
                        if (lower.startsWith('blob:')) return '⚠️ Temporary preview link (blob:). Wait 1–2s and copy image address again.';
                        if (lower.includes(albumPath) || lower.includes(galleryPath)) return '⚠️ Album/gallery link won\'t load in-game. Right-click image → "Copy image address".';
                        return null;
                    };

                    const validateRowUrl = () => {
                        const stripped = stripProto(urlInput.value);
                        if (urlInput.value !== stripped) urlInput.value = stripped;
                        const val = stripped;
                        urlHint.style.display = 'none';
                        const err = val ? isInvalidHostedUrl(val) : null;
                        if (!val) {
                            urlField.setBorderColor('#8a6d28');
                            if (statusBadge) {
                                statusBadge.textContent = '⚠ Upload';
                                statusBadge.style.backgroundColor = '#362b16';
                                statusBadge.style.color = '#ffd166';
                                statusBadge.style.borderColor = '#8a6d28';
                            }
                        } else if (err) {
                            urlField.setBorderColor('#d9534f');
                            urlHint.style.display = 'block';
                            urlHint.style.color = '#ff8080';
                            urlHint.textContent = err;
                        } else {
                            urlField.setBorderColor('#5cb85c');
                            if (statusBadge) {
                                statusBadge.textContent = '✓ Hosted';
                                statusBadge.style.backgroundColor = '#1c3320';
                                statusBadge.style.color = '#8ce68c';
                                statusBadge.style.borderColor = '#3c6e44';
                            }
                        }
                        ctrl.syncVisual();
                    };

                    urlInput.addEventListener('click', e => e.stopPropagation());
                    urlInput.addEventListener('input', validateRowUrl);
                    urlInput.addEventListener('paste', () => setTimeout(validateRowUrl, 1));
                    urlInput.addEventListener('keydown', e => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (!applyProfileBtn.disabled) applyProfileBtn.click();
                        }
                    });

                    urlContainer = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '2px', width: '100%' }, [urlField.wrap, urlHint]);
                    ctrl.urlContainer = urlContainer;
                }
                let keycapEl;
                if (isHero) {
                    keycapEl = el('div', { className: 'tp-export-keycap is-hero', title: 'Click to include/exclude tiles.png from download' }, {
                        display: 'flex', flexDirection: 'column', gap: '6px', padding: '7px 8px',
                        width: '368px', maxWidth: '100%', alignSelf: 'center', boxSizing: 'border-box'
                    }, [
                        thumbBox,
                        el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }, [
                            el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px', minWidth: '0' }, [
                                ledDot,
                                el('strong', { text: 'tiles.png' }, { fontSize: '12.5px', color: '#fff' }),
                                statusBadge,
                                el('span', { text: '• ' + entry.sourceName }, {
                                    fontSize: '11px', color: '#9aa2b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                                })
                            ]),
                            copyBtn
                        ]),
                        urlContainer
                    ]);
                } else if (isStatic) {
                    const infoCol = el('div', {}, {
                        display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '3px', flex: '1', minWidth: '0'
                    }, [
                        el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' }, [
                            ledDot,
                            el('strong', { text: entry.filename }, { fontSize: '11.5px', color: '#eee', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' })
                        ]),
                        el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }, [
                            statusBadge,
                            el('span', { text: shortSource, title: entry.sourceName }, { fontSize: '10px', color: '#9aa0b0' })
                        ])
                    ]);

                    keycapEl = el('div', { className: 'tp-export-keycap', title: 'Click to include/exclude ' + entry.filename + ' from download' }, {
                        display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '5px', padding: '6px 8px', boxSizing: 'border-box'
                    }, [
                        el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }, [
                            infoCol,
                            el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: '0' }, [thumbBox, copyBtn])
                        ]),
                        urlContainer
                    ]);
                } else {
                    keycapEl = el('div', { className: 'tp-export-keycap', title: 'Click to include/exclude ' + entry.filename + ' from download' }, {
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: '3px', padding: '4px 4px 5px 4px', boxSizing: 'border-box'
                    }, [
                        el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '2px' }, [
                            el('div', {}, { display: 'flex', alignItems: 'center', gap: '3px', minWidth: '0' }, [
                                ledDot,
                                el('span', { text: shortLabel || entry.filename }, { fontSize: '10px', fontWeight: '700', color: '#e6e9f0' })
                            ]),
                            copyBtn
                        ]),
                        thumbBox,
                        el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px', width: '100%' }, [
                            statusBadge,
                            el('span', { text: shortSource, title: entry.sourceName }, {
                                fontSize: '9px', color: '#9aa0b0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                            })
                        ]),
                        urlContainer
                    ]);
                }

                keycapEl.dataset.exportFile = entry.filename;
                ctrl.keycapEl = keycapEl;
                ctrl.syncVisual = () => {
                    const needsUp = hasPendingUpload();
                    keycapEl.classList.toggle('is-depressed', ctrl.selected);
                    keycapEl.classList.toggle('is-raised', !ctrl.selected);
                    keycapEl.classList.toggle('is-needs-upload', ctrl.selected && needsUp);
                    if (ctrl.selected) {
                        ledDot.style.backgroundColor = needsUp ? '#ffca47' : '#69f07a';
                        ledDot.style.boxShadow = needsUp
                            ? '0 0 6px rgba(255, 202, 71, 0.95), inset 0 1px 1px rgba(255, 255, 255, 0.75)'
                        : '0 0 6px rgba(105, 240, 122, 0.95), inset 0 1px 1px rgba(255, 255, 255, 0.75)';
                    } else {
                        ledDot.style.backgroundColor = '#262930';
                        ledDot.style.boxShadow = 'inset 0 1px 1px rgba(255, 255, 255, 0.12)';
                    }
                };

                keycapEl.addEventListener('click', () => {
                    if (autoStartUpload && !uploadAborted && applyProfileBtn.disabled) return;
                    ctrl.selected = !ctrl.selected;
                    ctrl.syncVisual();
                    syncDialogState();
                });
                keycapEl.addEventListener('contextmenu', async e => {
                    if (e.target.closest('input')) return;
                    e.preventDefault();
                    e.stopPropagation();
                    await triggerCardCopy();
                });

                ctrl.syncVisual();
                rowControls.push(ctrl);
                return ctrl;
            };
            const deckContainer = el('div', {}, {
                display: 'flex', flexDirection: 'column', gap: '8px', width: '100%'
            });

            const renderDeckLayout = () => {
                deckContainer.innerHTML = '';
                rowControls.length = 0;

                if (!showUrlInputs) {
                    const tilesEntry = byName.get('tiles.png');
                    if (tilesEntry) deckContainer.appendChild(buildKeycap(tilesEntry, { mode: 'hero' }).keycapEl);

                    const animMirrorRow = el('div', {}, {
                        display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', width: '100%'
                    });

                    Config.ANIMATED_GROUPS.forEach(group => {
                        const subRow = el('div', {}, {
                            display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '4px'
                        });
                        group.items.forEach(it => {
                            const ent = byName.get(it.file);
                            if (ent) {
                                subRow.appendChild(buildKeycap(ent, { mode: 'sub', shortLabel: it.short }).keycapEl);
                            }
                        });
                        const tray = el('div', {}, {
                            backgroundColor: '#141519', border: '1px solid #2e313a', borderRadius: '6px',
                            padding: '5px', display: 'flex', flexDirection: 'column', gap: '4px',
                            boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.5)'
                        }, [
                            el('div', { text: group.name }, { fontSize: '10.5px', fontWeight: '600', color: '#ccc', textAlign: 'center' }),
                            subRow
                        ]);
                        animMirrorRow.appendChild(tray);
                    });
                    deckContainer.appendChild(animMirrorRow);

                    const staticMirrorRow = el('div', {}, {
                        display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px', width: '100%'
                    });
                    Config.STATIC_EXTRAS.forEach(it => {
                        const ent = byName.get(it.file);
                        if (ent) staticMirrorRow.appendChild(buildKeycap(ent, { mode: 'static' }).keycapEl);
                    });
                    deckContainer.appendChild(staticMirrorRow);
                } else {
                    const urlGrid = el('div', {}, {
                        display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '7px', width: '100%'
                    });
                    entries.forEach(ent => {
                        const ctrl = buildKeycap(ent, { mode: 'static' });
                        if (ent.filename === 'tiles.png') ctrl.keycapEl.style.gridColumn = '1 / -1';
                        urlGrid.appendChild(ctrl.keycapEl);
                    });
                    deckContainer.appendChild(urlGrid);
                }
            };

            const playFlipReflow = (firstCards, firstThumbs, firstDialogH) => {
                if (typeof Element.prototype.animate !== 'function') return;

                const lastDialogH = dialog.getBoundingClientRect().height;
                if (firstDialogH && lastDialogH && Math.abs(firstDialogH - lastDialogH) > 1) {
                    dialog.style.overflow = 'hidden';
                    const dlgAnim = dialog.animate([
                        { height: `${firstDialogH}px` },
                        { height: `${lastDialogH}px` }
                    ], { duration: 310, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
                    dlgAnim.onfinish = () => { dialog.style.overflow = ''; };
                }

                rowControls.forEach((ctrl, idx) => {
                    const elNode = ctrl.keycapEl;
                    const first = firstCards.get(ctrl.entry.filename);
                    if (!elNode || !first || !first.width || !first.height) return;
                    const last = elNode.getBoundingClientRect();
                    if (!last.width || !last.height) return;

                    const dx = first.left - last.left;
                    const dy = first.top - last.top;
                    const sx = first.width / last.width;
                    const sy = first.height / last.height;

                    const firstThumb = firstThumbs.get(ctrl.entry.filename);
                    const lastThumb = ctrl.thumbBox?.getBoundingClientRect();

                    if (ctrl.entry.filename === 'tiles.png') {
                        elNode.style.transformOrigin = 'top left';
                        elNode.style.zIndex = '20';
                        const anim = elNode.animate([
                            { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, boxShadow: '0 8px 22px rgba(0, 0, 0, 0.7)' },
                            { transform: 'translate(0, 0) scale(1, 1)' }
                        ], { duration: 310, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' });
                        anim.onfinish = () => { elNode.style.transformOrigin = ''; elNode.style.zIndex = ''; };

                        if (ctrl.thumbBox && firstThumb && lastThumb && lastThumb.width && lastThumb.height) {
                            const tdx = (firstThumb.left - lastThumb.left) / sx;
                            const tdy = (firstThumb.top - lastThumb.top) / sy;
                            const uniformScale = (firstThumb.width / lastThumb.width);
                            ctrl.thumbBox.style.transformOrigin = 'top left';
                            const tAnim = ctrl.thumbBox.animate([
                                { transform: `translate(${tdx}px, ${tdy}px) scale(${uniformScale / sx}, ${uniformScale / sy})` },
                                { transform: 'translate(0, 0) scale(1, 1)' }
                            ], { duration: 310, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' });
                            tAnim.onfinish = () => { ctrl.thumbBox.style.transformOrigin = ''; };
                        }
                        return;
                    }

                    const delay = Math.round((idx * 10) + (Math.random() * 42));
                    const duration = Math.round(330 + (Math.random() * 85));
                    const liftScale = 1.05 + (Math.random() * 0.025);
                    elNode.style.transformOrigin = 'center center';
                    elNode.style.zIndex = String(10 + idx);

                    const cardAnim = elNode.animate([
                        {
                            transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
                            boxShadow: '1px 2px 4px rgba(0, 0, 0, 0.55)',
                            offset: 0
                        },
                        {
                            transform: `translate(${dx}px, ${dy - 4}px) scale(${sx * liftScale}, ${sy * liftScale})`,
                            boxShadow: '0 14px 26px rgba(0, 0, 0, 0.88), 0 0 0 1px rgba(142, 202, 230, 0.35)',
                            offset: 0.22
                        },
                        {
                            transform: 'translate(0px, -2px) scale(1.018, 1.018)',
                            boxShadow: '0 8px 16px rgba(0, 0, 0, 0.72)',
                            offset: 0.86
                        },
                        {
                            transform: 'translate(0px, 0px) scale(1, 1)',
                            offset: 1
                        }
                    ], {
                        duration,
                        delay,
                        easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
                        fill: 'backwards'
                    });
                    cardAnim.onfinish = () => { elNode.style.transformOrigin = ''; elNode.style.zIndex = ''; };

                    if (ctrl.thumbBox && firstThumb && lastThumb && lastThumb.width && lastThumb.height) {
                        const invSx = 1 / sx;
                        const invSy = 1 / sy;
                        ctrl.thumbBox.style.transformOrigin = 'center center';
                        const spriteAnim = ctrl.thumbBox.animate([
                            { transform: `scale(${invSx}, ${invSy})`, offset: 0 },
                            { transform: `scale(${invSx}, ${invSy})`, offset: 0.22 },
                            { transform: 'scale(1, 1)', offset: 1 }
                        ], {
                            duration,
                            delay,
                            easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
                            fill: 'backwards'
                        });
                        spriteAnim.onfinish = () => { ctrl.thumbBox.style.transformOrigin = ''; };
                    }
                });
            };

            const setUrlBoxesVisible = (vis, animate = true) => {
                const firstCards = new Map();
                const firstThumbs = new Map();
                let firstDialogH = 0;
                if (animate) {
                    firstDialogH = dialog.getBoundingClientRect().height;
                    rowControls.forEach(x => {
                        if (x.keycapEl) firstCards.set(x.entry.filename, x.keycapEl.getBoundingClientRect());
                        if (x.thumbBox) firstThumbs.set(x.entry.filename, x.thumbBox.getBoundingClientRect());
                    });
                }
                const prevVals = new Map(rowControls.filter(x => x.urlInput).map(x => [x.entry.filename, x.urlInput.value]));
                const prevSel = new Map(rowControls.map(x => [x.entry.filename, x.selected]));
                showUrlInputs = Boolean(vis);
                editUrlsSpan.textContent = 'Edit URLs';
                editUrlsLink.classList.toggle('tp-btn-latched', showUrlInputs);
                editUrlsLink.style.color = showUrlInputs ? '#ffe866' : '#cbd2e1';
                editUrlsLink.style.borderColor = showUrlInputs ? '#8a6d28' : '';
                editUrlsLink.style.backgroundColor = showUrlInputs ? '#2b2616' : '';
                renderDeckLayout();
                rowControls.forEach(x => {
                    if (prevVals.has(x.entry.filename) && x.urlInput) x.urlInput.value = prevVals.get(x.entry.filename);
                    if (prevSel.has(x.entry.filename)) x.selected = prevSel.get(x.entry.filename);
                    x.syncVisual();
                });
                if (animate && firstCards.size > 0) playFlipReflow(firstCards, firstThumbs, firstDialogH);
            };

            renderDeckLayout();
            if (showUrlInputs) setUrlBoxesVisible(true, false);
            editUrlsLink.addEventListener('click', () => setUrlBoxesVisible(!showUrlInputs, true));

            let preferZipBundle = true;
            const zipLed = el('span', { className: 'tp-led-dot is-green' });
            const zipToggleBtn = el('button', {
                type: 'button',
                className: 'tp-btn tp-btn-latched',
                title: 'Bundle multiple downloaded PNGs into a .zip archive'
            }, {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 10px',
                fontSize: '11.5px',
                fontWeight: '600',
                whiteSpace: 'nowrap'
            }, [zipLed, el('span', { text: 'Bundle .zip' })]);
            zipToggleBtn.addEventListener('click', () => {
                if (zipToggleBtn.disabled) return;
                preferZipBundle = !preferZipBundle;
                syncDialogState();
            });

            const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' }, { padding: '5px 11px', fontSize: '12px' });
            cancelBtn.addEventListener('click', () => {
                uploadAborted = true;
                close('cancel');
            });

            const hasUnhostedRows = () => rowControls.some(x => x.entry.hasUrlBox && !x.urlInput.value.trim());
            const downloadSelBtn = el('button', { className: 'tp-btn tp-btn-primary' }, { padding: '5px 11px', fontSize: '12px', whiteSpace: 'nowrap' });
            const applyProfileBtn = el('button', {
                className: 'tp-btn tp-btn-green',
                text: 'Apply to Profile →'
            }, { padding: '5px 13px', fontSize: '12px', fontWeight: '700', whiteSpace: 'nowrap' });
            const syncDialogState = () => {
                const count = rowControls.filter(x => x.selected).length;
                const multi = count > 1;
                const isZipOn = multi && preferZipBundle;
                selToggleLink.textContent = count === rowControls.length && rowControls.length > 0 ? 'Select None' : 'Select All';
                zipToggleBtn.disabled = !multi;
                zipToggleBtn.classList.toggle('tp-btn-latched', isZipOn);
                zipLed.classList.toggle('is-green', isZipOn);
                zipToggleBtn.title = !multi
                    ? 'Select 2 or more files to bundle as .zip'
                : (isZipOn ? 'Bundling selected files into a .zip archive (Click to download individual PNGs)' : 'Downloading individual PNG files (Click to bundle as .zip)');
                downloadSelBtn.disabled = count === 0;
                downloadSelBtn.textContent = count === 0 ? 'Download' : 'Download (' + count + ')';
                applyProfileBtn.textContent = (canAutoUpload && hasUnhostedRows()) ? '☁ Upload & Apply →' : 'Apply to Profile →';
            };

            rowControls.forEach(({ urlInput }) => {
                if (urlInput) {
                    urlInput.addEventListener('input', syncDialogState);
                    urlInput.addEventListener('paste', () => setTimeout(syncDialogState, 1));
                }
            });
            selToggleLink.addEventListener('click', () => {
                const next = !rowControls.every(x => x.selected);
                rowControls.forEach(x => { x.selected = next; x.syncVisual(); });
                syncDialogState();
            });
            selModLink.addEventListener('click', () => {
                if (!hasAnyModified) return;
                rowControls.forEach(x => { x.selected = x.entry.modified; x.syncVisual(); });
                syncDialogState();
            });

            downloadSelBtn.addEventListener('click', async () => {
                const chosen = rowControls.filter(x => x.selected).map(x => x.entry);
                if (!chosen.length) return;
                await executeDownload(chosen, !zipToggleBtn.disabled && preferZipBundle && chosen.length > 1, downloadSelBtn);
            });

            const applyErrorMsg = el('div', {}, {
                fontSize: '11px', color: '#ff8080', display: 'none', textAlign: 'right'
            });

            const commitAndApplyProfile = async () => {
                if (uploadAborted) return;
                applyErrorMsg.style.display = 'none';
                applyProfileBtn.disabled = true;
                applyProfileBtn.textContent = 'Applying...';
                const fieldValues = {};
                let hostedTilesUrl = null;
                let anyExtraHosted = false;

                CanvasEngine.rebuildComposite();
                const postBakeTilesHash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                for (const { entry, urlInput } of rowControls) {
                    const typed = urlInput ? ensureProto(urlInput.value) : entry.resolvedUrl;
                    if (typed && !State.isLocalDataUrl(typed)) {
                        if (entry.hash) Storage.saveCachedUrlForHash(entry.hash, typed);
                        if (entry.filename === 'tiles.png') {
                            if (postBakeTilesHash) Storage.saveCachedUrlForHash(postBakeTilesHash, typed);
                            hostedTilesUrl = typed;
                            if (State.basePack?.slug === Config.CUSTOM_SLUG && !State.isTilesModified()) {
                                const loadedImg = await ImageLoader.loadExternalCORS(typed);
                                if (loadedImg) await applyCustomTilesAsset({ url: typed, img: loadedImg, label: 'Hosted' });
                            }
                        } else if (entry.filename in State.extraAssignments) {
                            State.extraAssignments[entry.filename] = typed;
                            State.clearExtraRecolor(entry.filename);
                            anyExtraHosted = true;
                        }
                    }
                    fieldValues[entry.formLabel] = typed || entry.fallbackUrl || '';
                }

                if (hostedTilesUrl) {
                    await Storage.upgradeMatchingPresetWithUrl(hostedTilesUrl);
                } else if (anyExtraHosted && State.presetBaseline?.name) {
                    const presets = Storage.getPresets();
                    const p = presets.find(x => !x.sampleId && x.name === State.presetBaseline.name);
                    if (p) {
                        p.code = await ShareCodec.encode(p.name);
                        Storage.setPresets(presets);
                    }
                }
                if (hostedTilesUrl || anyExtraHosted) Storage.saveState();

                if (uploadAborted) return;
                await ProfileSync.submitFieldValues(fieldValues);
                const appliedPresetName = (!Object.values(Dialogs.getResetCategoryStatus()).some(Boolean) && State.presetBaseline?.name)
                ? State.presetBaseline.name
                : (!State.isAnythingModified() && State.basePack?.slug !== Config.CUSTOM_SLUG ? State.basePack.name : '');
                try {
                    if (appliedPresetName) localStorage.setItem('tp_rpg_mixer_active_name_v1', appliedPresetName);
                    else localStorage.removeItem('tp_rpg_mixer_active_name_v1');
                } catch (_) {}
                window.dispatchEvent(new CustomEvent('tp-workshop-profile-applied', { detail: { name: appliedPresetName } }));
                close('applied');
                if (onAppliedToProfile) onAppliedToProfile();
            };

            const runAutoUpload = async () => {
                const toUpload = rowControls.filter(x => x.entry.hasUrlBox && !x.urlInput.value.trim());
                if (!toUpload.length) {
                    await commitAndApplyProfile();
                    return;
                }

                applyErrorMsg.style.display = 'none';
                applyProfileBtn.disabled = true;
                downloadSelBtn.disabled = true;
                selToggleLink.disabled = true;
                selModLink.disabled = true;
                rowControls.forEach(x => { if (x.urlInput) x.urlInput.disabled = true; });

                const makeStatusHandler = (idx, targetInput) => statusTxt => {
                    if (uploadAborted) return;
                    targetInput.placeholder = statusTxt;
                    const secMatch = statusTxt.match(/(\d+s(?:\s*\(retry\))?)/);
                    if (secMatch) {
                        const isQueue = statusTxt.includes('Catbox processing');
                        applyProfileBtn.textContent = (isQueue ? '⏳ Catbox processing ' : '⏳ Uploading ') + (idx + 1) + '/' + toUpload.length + ' (' + secMatch[1] + ')...';
                    } else if (statusTxt.startsWith('Catbox queue busy')) {
                        applyProfileBtn.textContent = '⏳ Retrying ' + (idx + 1) + '/' + toUpload.length + '...';
                    }
                };

                for (let i = 0; i < toUpload.length; i++) {
                    if (uploadAborted) return;
                    const { entry, urlInput, thumbBox } = toUpload[i];
                    applyProfileBtn.textContent = '⏳ Uploading ' + (i + 1) + '/' + toUpload.length + '...';
                    urlInput.placeholder = 'Uploading ' + entry.filename + '...';
                    urlInput.style.borderColor = '#ffd166';

                    const blob = await entry.getBlob();
                    if (uploadAborted) return;
                    const res = await ImageLoader.uploadBlobToHost(
                        blob,
                        entry.filename,
                        makeStatusHandler(i, urlInput),
                        catboxUrl => Storage.applyBackgroundCatboxUpgrade(entry, catboxUrl, { resubmitProfile: true })
                    );
                    if (uploadAborted) return;
                    if (!res.ok) {
                        setUrlBoxesVisible(true);
                        applyProfileBtn.disabled = false;
                        applyProfileBtn.textContent = '☁ Retry Upload →';
                        downloadSelBtn.disabled = false;
                        selToggleLink.disabled = false;
                        selModLink.disabled = !hasAnyModified;
                        rowControls.forEach(x => { if (x.urlInput) x.urlInput.disabled = false; });
                        urlInput.placeholder = 'e.g. catbox.moe or imgur.com';
                        urlInput.style.borderColor = '#d9534f';
                        applyErrorMsg.textContent = 'Auto-upload failed for ' + entry.filename + ': ' + res.error;
                        applyErrorMsg.style.display = 'block';
                        return;
                    }
                    launchSpriteToCloud(thumbBox);
                    urlInput.value = stripProto(res.url);
                    urlInput.dispatchEvent(new Event('input'));
                }

                if (uploadAborted) return;
                applyProfileBtn.textContent = '✓ Applying...';
                await new Promise(r => setTimeout(r, 260));
                await commitAndApplyProfile();
            };

            applyProfileBtn.addEventListener('click', async () => {
                if (canAutoUpload && hasUnhostedRows()) {
                    await runAutoUpload();
                    return;
                }
                const missing = rowControls.filter(x => x.entry.hasUrlBox && !x.urlInput.value.trim());
                if (missing.length > 0) {
                    setUrlBoxesVisible(true);
                    missing.forEach(x => { x.urlInput.style.borderColor = '#d9534f'; });
                    missing[0].urlInput.focus();
                    applyErrorMsg.textContent = 'Please enter a hosted image URL for ' + missing.map(x => x.entry.filename).join(', ') + ' first.';
                    applyErrorMsg.style.display = 'block';
                    return;
                }
                const albumPath = ['imgur.com', 'a', ''].join('/');
                const galleryPath = ['imgur.com', 'gallery', ''].join('/');
                const invalid = rowControls.filter(x => {
                    const u = x.urlInput ? x.urlInput.value.trim().toLowerCase() : '';
                    return x.entry.hasUrlBox && (u.startsWith('blob:') || u.includes(albumPath) || u.includes(galleryPath));
                });
                if (invalid.length > 0) {
                    setUrlBoxesVisible(true);
                    invalid[0].urlInput.focus();
                    applyErrorMsg.textContent = 'Please fix the invalid link for ' + invalid.map(x => x.entry.filename).join(', ') + ' before applying.';
                    applyErrorMsg.style.display = 'block';
                    return;
                }
                await commitAndApplyProfile();
            });

            const actionFooter = el('div', {}, {
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                borderTop: '1px solid #353945', paddingTop: '8px'
            }, [
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [downloadSelBtn, zipToggleBtn]),
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [cancelBtn, applyProfileBtn])
            ]);

            syncDialogState();
            dialog.append(deckContainer, applyErrorMsg, actionFooter);

            if (autoStartUpload && canAutoUpload && hasUnhostedRows()) {
                requestAnimationFrame(() => runAutoUpload());
            }
        }


        function openCustomAssetImportDialog({ title, expectedFiles }) {
            return new Promise(resolve => {
                let settled = false;
                const finish = res => {
                    if (settled) return;
                    settled = true;
                    resolve(res);
                };

                const { dialog, close } = createSubDialog({
                    title,
                    titleColor: '#8ecae6',
                    borderColor: '#3a7bd5',
                    width: '450px',
                    onClose: () => finish(null)
                });

                const expText = expectedFiles.map(f => {
                    const d = Config.EXPECTED_DIMENSIONS[f];
                    return d ? `${f} (${d.w}×${d.h})` : f;
                }).join(', ');

                const info = el('div', {}, { fontSize: '12px', color: '#bbb', lineHeight: '1.4' }, [
                    'Paste a direct image link (such as ', el('code', { text: 'i.imgur.com/example.png' }),
                    ') or choose a local ', el('b', { text: '.png' }), ' file. Expected: ', el('b', { text: expText }, { color: '#eee' })
                ]);

                const statusMsg = el('div', {}, { fontSize: '11px', color: '#888', minHeight: '15px', lineHeight: '1.35' });

                const validateDimensions = img => {
                    if (expectedFiles.length === 1) {
                        const check = ImageLoader.checkFileDimensions(expectedFiles[0], img);
                        if (!check.ok) return check;
                    }
                    return { ok: true };
                };

                const urlInput = el('input', {
                    type: 'text',
                    className: 'tp-input',
                    placeholder: 'i.imgur.com/example.png'
                }, { flex: '1', padding: '7px 9px' });

                const loadUrlBtn = el('button', { className: 'tp-btn tp-btn-primary', text: 'Load URL' });
                const handleLoadUrl = async () => {
                    const url = urlInput.value.trim();
                    if (!url) return;
                    if (/^blob:/i.test(url)) {
                        statusMsg.style.color = '#ff8080';
                        statusMsg.textContent = '⚠️ That is a temporary Imgur preview link (blob:). Wait 1–2 seconds for the upload to finish, then right-click → "Copy image address" again.';
                        return;
                    }
                    if (/imgur\.com\/(a|gallery)\//i.test(url)) {
                        statusMsg.style.color = '#ff8080';
                        statusMsg.textContent = '⚠️ That is an Imgur album/gallery link. Right-click the image itself and select "Copy image address".';
                        return;
                    }
                    loadUrlBtn.disabled = true;
                    loadUrlBtn.textContent = 'Loading...';
                    const img = await ImageLoader.loadExternalCORS(url);
                    loadUrlBtn.disabled = false;
                    loadUrlBtn.textContent = 'Load URL';

                    if (!img) {
                        statusMsg.style.color = '#ff8080';
                        statusMsg.textContent = 'Could not load image from URL (check link or host CORS permissions).';
                        return;
                    }
                    const dimCheck = validateDimensions(img);
                    if (!dimCheck.ok) {
                        statusMsg.style.color = '#ff8080';
                        statusMsg.textContent = `⚠️ ${dimCheck.message}`;
                        return;
                    }
                    finish({ type: 'url', url, img, label: 'Custom URL' });
                    close('loaded');
                };

                loadUrlBtn.addEventListener('click', handleLoadUrl);
                urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') handleLoadUrl(); });

                const fileInput = el('input', { type: 'file', accept: 'image/png,image/*' }, { display: 'none' });
                const browseBtn = el('button', { className: 'tp-btn tp-btn-green', text: 'Browse Local .png File...' }, { width: '100%', padding: '8px' });

                browseBtn.addEventListener('click', () => fileInput.click());
                fileInput.addEventListener('change', async () => {
                    const file = fileInput.files?.[0];
                    if (!file) return;
                    const res = await ImageLoader.loadLocalImageFile(file);
                    if (!res.ok) {
                        statusMsg.style.color = '#ff8080';
                        statusMsg.textContent = `⚠️ ${res.error}`;
                        return;
                    }
                    const dimCheck = validateDimensions(res.img);
                    if (!dimCheck.ok) {
                        statusMsg.style.color = '#ff8080';
                        statusMsg.textContent = `⚠️ ${dimCheck.message}`;
                        return;
                    }
                    finish({ type: 'file', url: res.dataUrl, img: res.img, label: file.name.replace(/\.png$/i, '') });
                    close('loaded');
                });

                const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
                cancelBtn.addEventListener('click', () => { finish(null); close('cancel'); });

                dialog.append(
                    info,
                    el('div', {}, { display: 'flex', gap: '6px' }, [urlInput, loadUrlBtn]),
                    el('div', { text: '— or —' }, { textAlign: 'center', fontSize: '11px', color: '#777' }),
                    fileInput,
                    browseBtn,
                    statusMsg,
                    el('div', {}, { display: 'flex', justifyContent: 'flex-end' }, [cancelBtn])
                );
                urlInput.focus();
            });
        }

        async function importPresetCategories(rawCode, options, onApplied) {
            const decoded = await ShareCodec.decode(rawCode);
            if (!decoded.ok) return decoded;
            const { data } = decoded;

            const warnings = [];
            const slugToIdx = new Map(State.packs.map((p, idx) => [p.slug, idx]));

            const chosenCategories = options?.categories || new Set();
            const explicitCells = Array.isArray(options?.cells) ? options.cells : null;
            const explicitExtras = Array.isArray(options?.extraFiles) ? options.extraFiles : null;

            const wantWalls = chosenCategories.has('walls');
            const wantElements = chosenCategories.has('elements');
            const wantPortalsBoosts = chosenCategories.has('portals_boosts');
            const wantSplatsVortex = chosenCategories.has('splats_vortex');

            let presetBaseIdx = State.packs.findIndex(p => p.slug === data.b);
            let presetCustomBaseImg = null;
            if (data.b === Config.CUSTOM_SLUG) {
                if (data.u) {
                    presetCustomBaseImg = await ImageLoader.loadExternalCORS(data.u);
                    if (!presetCustomBaseImg) {
                        warnings.push('Could not load custom base Tiles URL from preset; fell back to Classic for unswapped base cells.');
                    }
                }
                if (presetBaseIdx < 0) {
                    const classicIdx = State.packs.findIndex(p => p.slug === 'classic');
                    presetBaseIdx = classicIdx >= 0 ? classicIdx : 0;
                }
            } else if (presetBaseIdx < 0) {
                warnings.push('Preset base pack "' + data.b + '" not found on page; fell back to Classic.');
                const classicIdx = State.packs.findIndex(p => p.slug === 'classic');
                presetBaseIdx = classicIdx >= 0 ? classicIdx : 0;
            }

            const explicitCellSet = explicitCells ? new Set(explicitCells.map(([x, y]) => x + ',' + y)) : null;
            const wantCell = (x, y) => explicitCellSet ? explicitCellSet.has(x + ',' + y) : (x < 12 ? wantWalls : wantElements);

            if ((explicitCellSet && explicitCellSet.size > 0) || wantWalls || wantElements) {
                const presetCellSource = new Map();
                const neededPackIndices = new Set();

                if (data.b === Config.CUSTOM_SLUG && presetCustomBaseImg) {
                    const tmp = document.createElement('canvas');
                    tmp.width = Config.COLS * Config.TILE_SIZE;
                    tmp.height = Config.ROWS * Config.TILE_SIZE;
                    tmp.getContext('2d').drawImage(presetCustomBaseImg, 0, 0, tmp.width, tmp.height);
                    const sheetDataUrl = tmp.toDataURL('image/png');
                    const sheetImg = await ImageLoader.loadExternalCORS(sheetDataUrl);
                    if (sheetImg) {
                        CanvasEngine.registerCustomCellImage(sheetDataUrl, sheetImg, null);
                        for (let y = 0; y < Config.ROWS; y++) {
                            for (let x = 0; x < Config.COLS; x++) {
                                if (wantCell(x, y)) presetCellSource.set(x + ',' + y, sheetDataUrl);
                            }
                        }
                    }
                } else {
                    neededPackIndices.add(presetBaseIdx);
                    for (let y = 0; y < Config.ROWS; y++) {
                        for (let x = 0; x < Config.COLS; x++) {
                            if (wantCell(x, y)) presetCellSource.set(x + ',' + y, presetBaseIdx);
                        }
                    }
                }

                if (data.c && typeof data.c === 'object') {
                    for (const [slug, indices] of Object.entries(data.c)) {
                        if (!slugToIdx.has(slug)) {
                            warnings.push('Skipped missing pack "' + slug + '".');
                            continue;
                        }
                        const pIdx = slugToIdx.get(slug);
                        if (Array.isArray(indices)) {
                            indices.forEach(flat => {
                                const x = flat % Config.COLS;
                                const y = Math.floor(flat / Config.COLS);
                                if (x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS && wantCell(x, y)) {
                                    presetCellSource.set(x + ',' + y, pIdx);
                                    neededPackIndices.add(pIdx);
                                }
                            });
                        }
                    }
                }

                await Promise.all(Array.from(neededPackIndices).map(idx => ImageLoader.loadPackImage(State.packs[idx])));

                for (const [key, val] of presetCellSource.entries()) {
                    const [x, y] = key.split(',').map(Number);
                    State.cellAssignments[key] = val;
                    State.clearCellRecolor(x, y);
                }
            }
            const targetExtraFiles = new Set(explicitExtras || []);
            if (wantPortalsBoosts) Config.ANIMATED_GROUPS.forEach(g => g.items.forEach(it => targetExtraFiles.add(it.file)));
            if (wantSplatsVortex) Config.STATIC_EXTRAS.forEach(it => targetExtraFiles.add(it.file));

            if (targetExtraFiles.size > 0) {
                const resolveCodeExtra = async (token, file) => {
                    if (!token) return null;
                    if (typeof token === 'string' && token.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                        const url = token.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                        const img = await ImageLoader.loadExternalCORS(url);
                        if (!img) warnings.push('Could not load custom URL for ' + file + '.');
                        return img ? url : null;
                    }
                    if (slugToIdx.has(token)) {
                        const pIdx = slugToIdx.get(token);
                        const img = await ImageLoader.loadExtraImage(State.packs[pIdx], file);
                        return img ? pIdx : null;
                    }
                    warnings.push('Skipped missing pack "' + token + '" for ' + file + '.');
                    return null;
                };

                for (const file of targetExtraFiles) {
                    State.clearExtraRecolor(file);
                    if (data.e && file in data.e) {
                        State.extraAssignments[file] = await resolveCodeExtra(data.e[file], file);
                    } else if (data.b === Config.CUSTOM_SLUG) {
                        State.extraAssignments[file] = await resolveCodeExtra(data.be?.[file] ?? null, file);
                    } else {
                        const basePackObj = State.packs[presetBaseIdx];
                        const img = basePackObj ? await ImageLoader.loadExtraImage(basePackObj, file) : null;
                        State.extraAssignments[file] = img ? presetBaseIdx : null;
                    }
                }
            }

            const expandParams = (p = {}) => ({
                hue: Number(p.h) || 0,
                sat: p.s !== undefined ? Number(p.s) : 100,
                bright: p.b !== undefined ? Number(p.b) : 100,
                contrast: p.c !== undefined ? Number(p.c) : 100,
                tintEnabled: Boolean(p.te),
                tintColor: p.tc || '#00e5ff',
                tintStrength: p.ts !== undefined ? Number(p.ts) : 60,
                circleMask: Boolean(p.cm),
                circleRadius: p.cr !== undefined ? Number(p.cr) : 19,
                overlayMode: p.om || 'none',
                overlayOutline: Boolean(p.oo),
                overlayColor: p.oc || '#ffffff',
                overlayColors: p.ocs ? { ...p.ocs } : null,
                overlayAlpha: p.oa !== undefined ? Number(p.oa) : 28,
                overlayAlphas: p.oas ? { ...p.oas } : null,
                overlayWidths: p.ows ? { ...p.ows } : null,
                overlayDashes: p.ods ? { ...p.ods } : null,
                overlayThickness: p.ot !== undefined ? Number(p.ot) : 1
            });

            const cellItemsToBake = [];
            if (((explicitCellSet && explicitCellSet.size > 0) || wantWalls || wantElements) && Array.isArray(data.rc)) {
                for (const group of data.rc) {
                    if (!group || !Array.isArray(group.cells) || !group.cells.length) continue;
                    let srcVal = null;
                    if (group.src === Config.CUSTOM_SLUG && data.u) {
                        srcVal = data.u;
                    } else if (typeof group.src === 'string' && group.src.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                        srcVal = group.src.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                    } else if (slugToIdx.has(group.src)) {
                        srcVal = slugToIdx.get(group.src);
                    } else {
                        warnings.push('Skipped recolored tiles from missing pack "' + group.src + '".');
                        continue;
                    }

                    const params = expandParams(group.p);
                    group.cells
                        .map(flat => [flat % Config.COLS, Math.floor(flat / Config.COLS)])
                        .filter(([x, y]) => x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS && wantCell(x, y))
                        .forEach(([x, y]) => {
                        cellItemsToBake.push({ x, y, source: srcVal, params });
                    });
                }
            }

            const extraItemsToBake = [];
            if (targetExtraFiles.size > 0 && data.re && typeof data.re === 'object') {
                for (const [file, spec] of Object.entries(data.re)) {
                    if (!targetExtraFiles.has(file) || !spec) continue;
                    let srcVal = null;
                    if (spec.src === null) {
                        srcVal = null;
                    } else if (spec.src === Config.CUSTOM_SLUG && data.u) {
                        srcVal = data.u;
                    } else if (typeof spec.src === 'string' && spec.src.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                        srcVal = spec.src.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                    } else if (slugToIdx.has(spec.src)) {
                        srcVal = slugToIdx.get(spec.src);
                    } else {
                        warnings.push('Skipped recolored ' + file + ' (missing source).');
                        continue;
                    }

                    const actP = expandParams(spec.ap || spec.p || {});
                    const cdP = expandParams(spec.cp || spec.p || {});
                    extraItemsToBake.push({ file, source: srcVal, activeParams: actP, cooldownParams: cdP });
                }
            }

            if (cellItemsToBake.length > 0 || extraItemsToBake.length > 0) {
                const { bakedCells, bakedExtras } = await CanvasEngine.bakeRecoloredAssets({
                    cellItems: cellItemsToBake,
                    extraItems: extraItemsToBake
                });

                bakedCells.forEach(bc => {
                    State.cellAssignments[bc.x + ',' + bc.y] = bc.dataUrl;
                    State.recolorMeta['cell:' + bc.x + ',' + bc.y] = { source: bc.source, params: { ...bc.params } };
                });

                bakedExtras.forEach(be => {
                    State.extraAssignments[be.file] = be.dataUrl;
                    State.recolorMeta['extra:' + be.file] = {
                        source: be.source,
                        activeParams: { ...be.activeParams },
                        cooldownParams: { ...be.cooldownParams }
                    };
                });
            }

            if (onApplied) onApplied();
            return { ok: true, warnings };
        }

        async function applyMixShareCode(rawCode, onApplied, presetName = null) {
            const decoded = await ShareCodec.decode(rawCode);
            if (!decoded.ok) return decoded;
            const { data } = decoded;
            if (!presetName && data.n) presetName = data.n;

            const warnings = [];
            let targetBaseIdx = State.packs.findIndex(p => p.slug === data.b);

            if (data.b === Config.CUSTOM_SLUG) {
                if (data.u) {
                    const customImg = await ImageLoader.loadExternalCORS(data.u);
                    if (!customImg) {
                        return { ok: false, error: 'Could not load the custom base Tiles URL embedded in this code.' };
                    }
                    const customPack = {
                        name: presetName ? `${presetName} (Base)` : 'Custom Tiles',
                        slug: Config.CUSTOM_SLUG,
                        url: data.u,
                        img: customImg,
                        extras: {}
                    };
                    if (targetBaseIdx >= 0) State.packs[targetBaseIdx] = customPack;
                    else { State.packs.unshift(customPack); targetBaseIdx = 0; }
                } else {
                    const classicIdx = State.packs.findIndex(p => p.slug === 'classic');
                    targetBaseIdx = classicIdx >= 0 ? classicIdx : 0;
                }
            } else if (targetBaseIdx < 0) {
                warnings.push(`Base pack "${data.b}" not found on page; fell back to Classic.`);
                const classicIdx = State.packs.findIndex(p => p.slug === 'classic');
                targetBaseIdx = classicIdx >= 0 ? classicIdx : 0;
            }

            State.basePackIndex = targetBaseIdx;
            try { localStorage.removeItem(Config.RESET_PREFS_KEY); } catch (_) {}
            await ImageLoader.loadPackImage(State.basePack);

            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    State.cellAssignments[`${x},${y}`] = State.basePackIndex;
                }
            }

            const slugToIdx = new Map(State.packs.map((p, idx) => [p.slug, idx]));
            const resolveCodeExtra = async (token, file) => {
                if (!token) return null;
                if (typeof token === 'string' && token.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                    const url = token.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                    const img = await ImageLoader.loadExternalCORS(url);
                    if (!img) warnings.push(`Could not load custom URL for ${file}.`);
                    return img ? url : null;
                }
                if (slugToIdx.has(token)) {
                    const pIdx = slugToIdx.get(token);
                    const img = await ImageLoader.loadExtraImage(State.packs[pIdx], file);
                    return img ? pIdx : null;
                }
                warnings.push(`Skipped missing pack "${token}" for ${file}.`);
                return null;
            };

            if (data.b === Config.CUSTOM_SLUG) {
                State.customBaselineExtras = {};
                for (const item of Config.ALL_EXTRA_ITEMS) {
                    const val = await resolveCodeExtra(data.be?.[item.file] ?? null, item.file);
                    State.customBaselineExtras[item.file] = val;
                    State.extraAssignments[item.file] = val;
                }
            } else {
                State.customBaselineExtras = {};
                await Storage.assignBaseExtras(State.basePackIndex);
            }

            if (data.c && typeof data.c === 'object') {
                for (const [slug, indices] of Object.entries(data.c)) {
                    if (!slugToIdx.has(slug)) {
                        warnings.push(`Skipped missing pack "${slug}".`);
                        continue;
                    }
                    const pIdx = slugToIdx.get(slug);
                    await ImageLoader.loadPackImage(State.packs[pIdx]);
                    if (Array.isArray(indices)) {
                        indices.forEach(flat => {
                            const x = flat % Config.COLS;
                            const y = Math.floor(flat / Config.COLS);
                            if (x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS) {
                                State.cellAssignments[`${x},${y}`] = pIdx;
                            }
                        });
                    }
                }
            }

            if (data.e && typeof data.e === 'object') {
                for (const [file, token] of Object.entries(data.e)) {
                    if (file in State.extraAssignments) {
                        State.extraAssignments[file] = await resolveCodeExtra(token, file);
                    }
                }
            }

            State.recolorMeta = {};
            const expandParams = (p = {}) => ({
                hue: Number(p.h) || 0,
                sat: p.s !== undefined ? Number(p.s) : 100,
                bright: p.b !== undefined ? Number(p.b) : 100,
                contrast: p.c !== undefined ? Number(p.c) : 100,
                tintEnabled: Boolean(p.te),
                tintColor: p.tc || '#00e5ff',
                tintStrength: p.ts !== undefined ? Number(p.ts) : 60,
                circleMask: Boolean(p.cm),
                circleRadius: p.cr !== undefined ? Number(p.cr) : 19,
                overlayMode: p.om || 'none',
                overlayOutline: Boolean(p.oo),
                overlayColor: p.oc || '#ffffff',
                overlayColors: p.ocs ? { ...p.ocs } : null,
                overlayAlpha: p.oa !== undefined ? Number(p.oa) : 28,
                overlayAlphas: p.oas ? { ...p.oas } : null,
                overlayWidths: p.ows ? { ...p.ows } : null,
                overlayDashes: p.ods ? { ...p.ods } : null,
                overlayThickness: p.ot !== undefined ? Number(p.ot) : 1
            });

            const cellItemsToBake = [];
            if (Array.isArray(data.rc)) {
                for (const group of data.rc) {
                    if (!group || !Array.isArray(group.cells) || !group.cells.length) continue;
                    let srcVal = null;
                    if (group.src === Config.CUSTOM_SLUG && data.u) {
                        srcVal = data.u;
                    } else if (typeof group.src === 'string' && group.src.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                        srcVal = group.src.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                    } else if (slugToIdx.has(group.src)) {
                        srcVal = slugToIdx.get(group.src);
                    } else {
                        warnings.push(`Skipped recolored tiles from missing pack "${group.src}".`);
                        continue;
                    }

                    const params = expandParams(group.p);
                    group.cells
                        .map(flat => [flat % Config.COLS, Math.floor(flat / Config.COLS)])
                        .filter(([x, y]) => x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS)
                        .forEach(([x, y]) => {
                        cellItemsToBake.push({ x, y, source: srcVal, params });
                    });
                }
            }

            const extraItemsToBake = [];
            if (data.re && typeof data.re === 'object') {
                for (const [file, spec] of Object.entries(data.re)) {
                    if (!(file in State.extraAssignments) || !spec) continue;
                    let srcVal = null;
                    if (spec.src === null) {
                        srcVal = null;
                    } else if (spec.src === Config.CUSTOM_SLUG && data.u) {
                        srcVal = data.u;
                    } else if (typeof spec.src === 'string' && spec.src.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                        srcVal = spec.src.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                    } else if (slugToIdx.has(spec.src)) {
                        srcVal = slugToIdx.get(spec.src);
                    } else {
                        warnings.push(`Skipped recolored ${file} (missing source).`);
                        continue;
                    }

                    const actP = expandParams(spec.ap || spec.p || {});
                    const cdP = expandParams(spec.cp || spec.p || {});
                    extraItemsToBake.push({ file, source: srcVal, activeParams: actP, cooldownParams: cdP });
                }
            }

            if (cellItemsToBake.length > 0 || extraItemsToBake.length > 0) {
                const { bakedCells, bakedExtras } = await CanvasEngine.bakeRecoloredAssets({
                    cellItems: cellItemsToBake,
                    extraItems: extraItemsToBake
                });

                const bakedCellSet = new Set();
                bakedCells.forEach(({ x, y, dataUrl, source, params }) => {
                    State.cellAssignments[`${x},${y}`] = dataUrl;
                    State.recolorMeta[`cell:${x},${y}`] = { source, params: { ...params } };
                    bakedCellSet.add(`${x},${y}`);
                });
                cellItemsToBake.forEach(({ x, y, source }) => {
                    if (!bakedCellSet.has(`${x},${y}`)) {
                        warnings.push(`Skipped recolored tile (${x + 1},${y + 1}) (failed to load source "${source}").`);
                    }
                });

                const bakedExtraSet = new Set();
                bakedExtras.forEach(({ file, dataUrl, source, activeParams, cooldownParams }) => {
                    State.extraAssignments[file] = dataUrl;
                    State.recolorMeta[`extra:${file}`] = {
                        source,
                        activeParams: { ...activeParams },
                        cooldownParams: { ...cooldownParams }
                    };
                    bakedExtraSet.add(file);
                });
                extraItemsToBake.forEach(({ file }) => {
                    if (!bakedExtraSet.has(file)) {
                        warnings.push(`Skipped recolored ${file} (missing source).`);
                    }
                });
            }

            if (data.u && !State.isLocalDataUrl(data.u)) {
                CanvasEngine.rebuildComposite();
                const compHash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                const isUnbakedCustomBase = data.b === Config.CUSTOM_SLUG && Boolean(data.c || data.rc);
                if (isUnbakedCustomBase) {
                    if (compHash && Storage.getCachedUrlForHash(compHash) === data.u) {
                        Storage.removeCachedUrl(data.u);
                    }
                    if (State.basePack?.img) {
                        const baseC = document.createElement('canvas');
                        baseC.width = Config.COLS * Config.TILE_SIZE;
                        baseC.height = Config.ROWS * Config.TILE_SIZE;
                        baseC.getContext('2d').drawImage(State.basePack.img, 0, 0, baseC.width, baseC.height);
                        const baseHash = await Storage.computeCanvasHash(baseC);
                        if (baseHash && baseHash !== compHash) {
                            Storage.saveCachedUrlForHash(baseHash, data.u);
                        }
                    }
                } else if (compHash) {
                    Storage.saveCachedUrlForHash(compHash, data.u);
                }
            }

            if (Array.isArray(data.uh) && data.uh.length > 0) {
                const sourceLabel = presetName ? 'preset' : 'share code';
                warnings.push('Note: Un-uploaded local file(s) (' + data.uh.join(', ') + ') were not embedded in this ' + sourceLabel + '.');
            }

            State.presetBaseline = presetName ? {
                name: presetName,
                cells: { ...State.cellAssignments },
                extras: { ...State.extraAssignments },
                recolorMeta: JSON.parse(JSON.stringify(State.recolorMeta))
            } : null;

            if (onApplied) onApplied();
            return { ok: true, warnings };
        }

        function openDuplicatePresetDialog(baseName, existingNames) {
            return new Promise(resolve => {
                let settled = false;
                const finish = result => {
                    if (settled) return;
                    settled = true;
                    resolve(result);
                };

                const match = baseName.match(/^(.*?)(?:\s*\((\d+)\))?$/);
                const rootName = (match[1] || baseName).trim();
                let n = match[2] ? parseInt(match[2], 10) + 1 : 2;
                let uniqueName = `${rootName} (${n})`;
                while (existingNames.has(uniqueName.toLowerCase())) {
                    n++;
                    uniqueName = `${rootName} (${n})`;
                }

                const { dialog, close } = createSubDialog({
                    title: 'Duplicate Preset Name',
                    titleColor: '#ffd700',
                    borderColor: '#d4af37',
                    width: '400px',
                    onClose: () => finish({ action: 'cancel' })
                });

                const msg = el('div', {}, { fontSize: '12px', color: '#ccc', lineHeight: '1.45' }, [
                    'A preset named ', el('b', { text: `"${baseName}"` }, { color: '#fff' }),
                    ' already exists. What would you like to do?'
                ]);

                const overwriteBtn = el('button', { className: 'tp-btn tp-btn-danger', text: 'Overwrite' });
                overwriteBtn.addEventListener('click', () => {
                    finish({ action: 'overwrite', name: baseName });
                    close('overwrite');
                });

                const renameBtn = el('button', { className: 'tp-btn tp-btn-primary', text: `Save as "${uniqueName}"` });
                renameBtn.addEventListener('click', () => {
                    finish({ action: 'rename', name: uniqueName });
                    close('rename');
                });

                const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
                cancelBtn.addEventListener('click', () => {
                    finish({ action: 'cancel' });
                    close('cancel');
                });

                dialog.append(msg, el('div', {}, { display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }, [cancelBtn, renameBtn, overwriteBtn]));
            });
        }

        async function openPresetsDialog(onApplied, onNotice = null, onEnterStampMode = null, prefillName = null) {
            const closeX = el('button', { className: 'tp-btn', text: '✕', title: 'Close' }, {
                position: 'relative',
                zIndex: '12',
                padding: '4px 9px',
                fontSize: '12px',
                fontWeight: 'bold',
                lineHeight: '1'
            });
            let savedSize = null;
            try {
                const rawSize = localStorage.getItem(Config.PRESETS_SIZE_KEY);
                if (rawSize) savedSize = JSON.parse(rawSize);
            } catch (_) {}

            const { dialog, header, close } = createSubDialog({
                title: 'Mix Presets',
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: savedSize?.w ? `${Math.min(Math.round(window.innerWidth * 0.92), Math.max(420, savedSize.w))}px` : '480px',
                headerRight: closeX,
                floatingWindow: true,
                minWidth: 440,
                minHeight: 390,
                onBoundsChange: b => {
                    if (b.w >= 440 && b.h >= 390) {
                        try { localStorage.setItem(Config.PRESETS_SIZE_KEY, JSON.stringify(b)); } catch (_) {}
                    }
                }
            });

            Object.assign(dialog.style, {
                backgroundColor: '#16181f',
                backgroundImage: 'linear-gradient(180deg, #13151b 0%, #191c24 100%)',
                boxShadow: [
                    '0 22px 52px rgba(0, 0, 0, 0.92)',
                    'inset 0 6px 14px rgba(0, 0, 0, 0.85)',
                    'inset 0 -6px 14px rgba(0, 0, 0, 0.85)'
                ].join(', '),
                padding: '12px 14px 10px 14px',
                gap: '10px',
                height: `${Math.min(Math.round(window.innerHeight * 0.85), Math.max(420, savedSize?.h || 430))}px`,
                ...(typeof savedSize?.left === 'number' && typeof savedSize?.top === 'number' ? {
                    position: 'fixed',
                    left: `${Math.max(8, Math.min(window.innerWidth - 450, savedSize.left))}px`,
                    top: `${Math.max(8, Math.min(window.innerHeight - 400, savedSize.top))}px`,
                    margin: '0'
                } : {})
            });
            Object.assign(header.style, {
                backgroundColor: '#373c49',
                backgroundImage: 'linear-gradient(170deg, #474d5e 0%, #373c49 55%, #2b2f3b 100%)',
                borderTop: '1px solid #9aa3ba',
                borderLeft: '1px solid #828ba3',
                borderRight: '1px solid #181a21',
                borderBottom: '2px solid #0e1015',
                borderRadius: '8px 8px 5px 5px',
                padding: '10px 15px 9px 15px',
                margin: '-14px -16px 0 -16px',
                boxShadow: [
                    '0 6px 14px rgba(0, 0, 0, 0.85)',
                    '0 2px 4px rgba(0, 0, 0, 0.95)',
                    'inset 0 1px 0 rgba(255, 255, 255, 0.28)',
                    'inset 1px 0 0 rgba(255, 255, 255, 0.14)'
                ].join(', '),
                position: 'relative',
                zIndex: '3'
            });
            closeX.addEventListener('click', () => close('close'));

            let currentCode = await ShareCodec.encode();
            const shareBox = el('input', { type: 'text', readOnly: true, value: currentCode, className: 'tp-input' }, {
                flex: '1', minWidth: '0', color: '#8ecae6', borderColor: '#444', fontSize: '11px', fontFamily: 'monospace'
            });
            shareBox.addEventListener('focus', () => shareBox.select());

            const copyBtn = el('button', {
                className: 'tp-btn tp-btn-primary',
                text: '📋',
                title: 'Copy share code to clipboard (includes mix name when Include Name is lit)'
            }, {
                minWidth: '28px', height: '25px', lineHeight: '1', textAlign: 'center', flexShrink: '0', boxSizing: 'border-box', padding: '0 6px'
            });
            let copyResetTimer = null;
            const flashCopied = (label, tip = null) => {
                if (copyResetTimer) clearTimeout(copyResetTimer);
                copyBtn.textContent = label;
                if (tip) copyBtn.title = tip;
                copyBtn.className = 'tp-btn tp-btn-green';
                shareBox.style.borderColor = '#68c46c';
                copyResetTimer = setTimeout(() => {
                    copyBtn.textContent = '📋';
                    copyBtn.title = 'Copy share code to clipboard';
                    copyBtn.className = 'tp-btn tp-btn-primary';
                    shareBox.style.borderColor = '#444';
                }, 1400);
            };
            copyBtn.addEventListener('click', async () => {
                copyBtn.disabled = true;
                const hostRes = await ShareCodec.hostLocalAssetsForSharing(msg => {
                    copyBtn.textContent = '⏳';
                    copyBtn.title = msg;
                });
                copyBtn.disabled = false;

                if (!hostRes.ok) {
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#ffd166';
                    statusMsg.textContent = `⚠️ Could not auto-host local file (${hostRes.error}); copied code without unhosted file.`;
                } else if (hostRes.uploadedCount > 0) {
                    await refreshCurrentShareBox();
                    if (onApplied) await onApplied();
                }

                try {
                    await navigator.clipboard.writeText(currentCode);
                    flashCopied('✓', hostRes.uploadedCount > 0 ? 'Hosted & copied!' : 'Copied!');
                } catch (_) {
                    shareBox.select();
                    const ok = document.execCommand && document.execCommand('copy');
                    flashCopied(ok ? '✓' : 'Ctrl+C');
                }
            });

            const pasteBox = el('input', { type: 'text', placeholder: 'Paste TPB3:... code or URL', className: 'tp-input' }, {
                flex: '1', fontSize: '11px', fontFamily: 'monospace', minWidth: '0'
            });
            const loadCodeBtn = el('button', { className: 'tp-btn tp-btn-green', text: 'Load' });
            pasteBox.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!loadCodeBtn.disabled) loadCodeBtn.click();
                }
            });
            const statusMsg = el('div', {}, { fontSize: '11px', color: '#f28b82', display: 'none' });

            const parseCodeOrUrl = raw => {
                const s = (raw || '').trim();
                const m = s.match(/tpw=(TPB[23]:[A-Za-z0-9_-]+)/);
                if (!m) return { code: s, name: null };
                const nm = s.match(/(?:^|[#&?])name=([^&\s]+)/);
                let name = null;
                if (nm) {
                    try { name = decodeURIComponent(nm[1].replace(/\+/g, ' ')).trim() || null; } catch (_) {}
                }
                return { code: m[1], name };
            };
            const normalizeCodeOrUrl = raw => parseCodeOrUrl(raw).code;

            loadCodeBtn.addEventListener('click', async () => {
                loadCodeBtn.disabled = true;
                loadCodeBtn.textContent = 'Loading...';
                const parsed = parseCodeOrUrl(pasteBox.value);
                const res = await applyMixShareCode(parsed.code, onApplied, parsed.name);
                loadCodeBtn.disabled = false;
                loadCodeBtn.textContent = 'Load';
                if (!res.ok) {
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#f28b82';
                    statusMsg.textContent = res.error;
                } else {
                    close('loaded');
                    if (res.warnings.length > 0 && onNotice) onNotice(res.warnings.join(' '));
                }
            });

            let includeNameInLink = true;
            const nameToggleLed = el('span', { className: 'tp-led-dot' });
            const nameToggleLbl = el('span', { text: 'Include Name' }, {
                display: 'inline-block', transition: 'transform 0.08s ease'
            });
            const includeNameBtn = el('button', {
                type: 'button',
                className: 'tp-btn',
                title: 'Toggle embedding preset/mix name in generated share links'
            }, {
                height: '19px', padding: '0 6px', fontSize: '10px', fontWeight: '700', lineHeight: '1',
                display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: '0', outline: 'none'
            }, [nameToggleLed, nameToggleLbl]);

            const syncIncludeNameBtn = () => {
                const active = includeNameInLink;
                nameToggleLed.classList.toggle('is-amber', active);
                includeNameBtn.classList.toggle('tp-btn-latched', active);
                includeNameBtn.classList.toggle('tp-btn-amber-lit', active);
            };
            syncIncludeNameBtn();

            let shareCodeSeq = 0;
            const refreshCurrentShareBox = async () => {
                const seq = ++shareCodeSeq;
                const activeName = includeNameInLink
                ? (nameInput.value.trim() || State.presetBaseline?.name || null)
                : null;
                const nextCode = await ShareCodec.encode(activeName);
                if (seq !== shareCodeSeq) return;
                currentCode = nextCode;
                shareBox.value = currentCode;
            };

            includeNameBtn.addEventListener('click', () => {
                includeNameInLink = !includeNameInLink;
                syncIncludeNameBtn();
                refreshCurrentShareBox();
            });

            const buildShareUrl = async (code, rawName = null, customTilesUrl = null) => {
                const targetName = includeNameInLink ? (rawName || '').trim() : '';
                const finalCode = await ShareCodec.withEmbeddedName(code, targetName, customTilesUrl);
                return window.location.origin + '/textures#tpw=' + finalCode;
            };

            const copyLinkBtn = el('button', {
                className: 'tp-btn',
                text: '🔗',
                title: 'Copy clickable shareable URL (opens directly in Texture Workshop)'
            }, {
                height: '25px', minWidth: '28px', lineHeight: '1', flexShrink: '0', boxSizing: 'border-box', padding: '0 6px', color: '#8ecae6'
            });
            let linkResetTimer = null;
            copyLinkBtn.addEventListener('click', async () => {
                if (linkResetTimer) clearTimeout(linkResetTimer);
                copyLinkBtn.disabled = true;
                const hostRes = await ShareCodec.hostLocalAssetsForSharing(msg => {
                    copyLinkBtn.textContent = '⏳';
                    copyLinkBtn.title = msg;
                    copyLinkBtn.style.color = '#ffd166';
                });
                copyLinkBtn.disabled = false;
                copyLinkBtn.title = 'Copy clickable shareable URL (opens directly in Texture Workshop)';

                if (!hostRes.ok) {
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#ffd166';
                    statusMsg.textContent = `⚠️ Could not auto-host local file (${hostRes.error}); copied link without unhosted file.`;
                } else if (hostRes.uploadedCount > 0) {
                    await refreshCurrentShareBox();
                    if (onApplied) await onApplied();
                }

                const currentName = nameInput.value.trim() || State.presetBaseline?.name || null;
                const url = await buildShareUrl(currentCode, currentName);
                try {
                    await navigator.clipboard.writeText(url);
                    copyLinkBtn.textContent = '✓';
                    copyLinkBtn.style.color = '#8ce68c';
                    copyLinkBtn.style.borderColor = '#68c46c';
                    linkResetTimer = setTimeout(() => {
                        copyLinkBtn.textContent = '🔗';
                        copyLinkBtn.style.color = '#8ecae6';
                        copyLinkBtn.style.borderColor = '';
                    }, 1600);
                } catch (_) {
                    copyLinkBtn.textContent = '🔗';
                    copyLinkBtn.style.color = '#8ecae6';
                }
            });

            const shareSection = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' }, [
                el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }, [
                    el('span', { text: 'Current Mix Code' }, { fontSize: '11px', fontWeight: '600', color: '#9aa2b8', whiteSpace: 'nowrap' }),
                    includeNameBtn
                ]),
                el('div', {}, { display: 'flex', gap: '4px' }, [shareBox, copyBtn, copyLinkBtn])
            ]);

            const pasteField = UIHelpers.makePasteableInput(pasteBox, {
                validate: text => {
                    const norm = normalizeCodeOrUrl(text);
                    if (norm.startsWith('TPB3:') || norm.startsWith('TPB2:')) {
                        statusMsg.style.display = 'none';
                        return true;
                    }
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#ffd166';
                    statusMsg.textContent = 'Clipboard does not contain a TPB3: or TPB2: share code.';
                    return false;
                }
            });
            const loadSection = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' }, [
                el('span', { text: 'Load Share Code' }, { fontSize: '11px', fontWeight: '600', color: '#9aa2b8' }),
                el('div', {}, { display: 'flex', gap: '4px' }, [pasteField.wrap, loadCodeBtn])
            ]);

            const codesGrid = el('div', {}, {
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '8px'
            }, [shareSection, loadSection]);

            const nameInput = el('input', {
                type: 'text',
                value: prefillName || State.presetBaseline?.name || '',
                placeholder: 'Preset name (e.g. Dark Ranked Mix)',
                className: 'tp-input'
            }, { flex: '1', minWidth: '0' });
            nameInput.addEventListener('input', refreshCurrentShareBox);
            refreshCurrentShareBox();
            const groupSelect = el('select', { className: 'tp-input', title: 'Target group for new preset' }, {
                padding: '5px 6px', fontSize: '11px', maxWidth: '125px', cursor: 'pointer'
            });
            const savePresetBtn = el('button', { className: 'tp-btn tp-btn-primary', text: 'Save Current' }, {
                whiteSpace: 'nowrap',
                padding: '5px 12px',
                fontWeight: '700'
            });
            const addGroupBtn = el('button', { className: 'tp-btn', text: '+ Group', title: 'Create a new collapsible preset group' }, {
                padding: '5px 8px', fontSize: '11px', color: '#8ecae6', whiteSpace: 'nowrap'
            });
            const presetListBox = el('div', {}, {
                display: 'flex', flexDirection: 'column', gap: '8px', flex: '1', minHeight: '140px', overflowY: 'auto', paddingRight: '2px'
            });

            const BIN_ICONS = ['★', '🚧', '🏆', '🎨', '🧪', '🔥', '❄️', '🌙', '⚡', '💎', '📁', '🎯'];

            const binBar = el('div', {}, {
                display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'nowrap',
                overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'thin',
                backgroundColor: '#12141a', border: '1px solid #2e323d', borderRadius: '5px',
                padding: '4px 7px', boxShadow: 'inset 0 1px 4px rgba(0, 0, 0, 0.85)'
            });
            binBar.addEventListener('wheel', e => {
                if (binBar.scrollWidth <= binBar.clientWidth) return;
                e.preventDefault();
                binBar.scrollLeft += (e.deltaY || e.deltaX);
            }, { passive: false });

            const openPinBinDialog = (editSlotIdx = null) => {
                const meta = Storage.getPresetGroups();
                const bins = Storage.getPresetBins();
                const existing = editSlotIdx !== null ? bins[editSlotIdx] : null;
                const pinnedOtherGroups = new Set(
                    bins.filter((_, i) => i !== editSlotIdx).map(b => b.group)
                );
                const availableGroups = meta.order.filter(g => !pinnedOtherGroups.has(g));
                if (!availableGroups.length) return;

                let chosenIcon = existing?.icon || '🚧';

                const { dialog: pinDlg, close: closePin } = createSubDialog({
                    title: existing ? 'Edit Pinned Group' : 'Pin Group to Bar',
                    titleColor: '#ffd700',
                    borderColor: '#d4af37',
                    width: '350px'
                });

                const grpSel = el('select', { className: 'tp-input' }, { width: '100%' });
                availableGroups.forEach(g => {
                    grpSel.appendChild(el('option', { value: g, text: g === 'Favorites' ? '★ Favorites' : g }));
                });
                if (existing && availableGroups.includes(existing.group)) grpSel.value = existing.group;

                const iconGrid = el('div', {}, {
                    display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '5px'
                });
                const iconBtns = BIN_ICONS.map(ic => {
                    const b = el('button', { type: 'button', className: 'tp-btn', text: ic }, {
                        padding: '5px', fontSize: '14px', textAlign: 'center'
                    });
                    b.addEventListener('click', () => {
                        chosenIcon = ic;
                        iconBtns.forEach(x => {
                            x.style.borderColor = x.textContent === chosenIcon ? '#ffd700' : '';
                            x.style.backgroundColor = x.textContent === chosenIcon ? '#2b2616' : '';
                        });
                    });
                    if (ic === chosenIcon) {
                        b.style.borderColor = '#ffd700';
                        b.style.backgroundColor = '#2b2616';
                    }
                    iconGrid.appendChild(b);
                    return b;
                });

                const cancelBtn = el('button', { type: 'button', className: 'tp-btn', text: 'Cancel' });
                cancelBtn.addEventListener('click', () => closePin('cancel'));

                const unpinBtn = existing ? el('button', { type: 'button', className: 'tp-btn tp-btn-danger', text: 'Unpin' }) : null;
                if (unpinBtn) {
                    unpinBtn.addEventListener('click', () => {
                        const nextBins = Storage.getPresetBins();
                        nextBins.splice(editSlotIdx, 1);
                        Storage.setPresetBins(nextBins);
                        closePin('unpin');
                        renderBinBar();
                    });
                }

                const savePinBtn = el('button', { type: 'button', className: 'tp-btn tp-btn-primary', text: 'Save Pin' });
                savePinBtn.addEventListener('click', () => {
                    const nextBins = Storage.getPresetBins();
                    const entry = { group: grpSel.value, icon: chosenIcon };
                    if (editSlotIdx !== null) nextBins[editSlotIdx] = entry;
                    else nextBins.push(entry);
                    Storage.setPresetBins(nextBins);
                    closePin('save');
                    renderBinBar();
                });

                pinDlg.append(
                    el('div', { text: 'Target Group:' }, { fontSize: '11px', color: '#bbb', fontWeight: '600' }),
                    grpSel,
                    el('div', { text: 'Pin Icon:' }, { fontSize: '11px', color: '#bbb', fontWeight: '600' }),
                    iconGrid,
                    el('div', {}, { display: 'flex', justifyContent: 'flex-end', gap: '6px', marginTop: '4px' }, [unpinBtn, cancelBtn, savePinBtn])
                );
            };

            const renderBinBar = () => {
                const bins = Storage.getPresetBins();
                const meta = Storage.getPresetGroups();
                const seen = new Set();
                const validBins = bins.filter(b => {
                    if (!meta.order.includes(b.group) || seen.has(b.group)) return false;
                    seen.add(b.group);
                    return true;
                });
                if (validBins.length !== bins.length) Storage.setPresetBins(validBins);

                binBar.innerHTML = '';
                binBar.appendChild(el('span', { text: 'Pins:' }, {
                    fontSize: '10.5px', fontWeight: '700', color: '#7f879c', marginRight: '2px', userSelect: 'none'
                }));

                validBins.forEach((bin, idx) => {
                    const isCompactStar = bin.group === 'Favorites' && bin.icon === '★';
                    const slot = el('button', {
                        type: 'button',
                        className: 'tp-btn',
                        title: `Drop preset here → ${bin.group} • Click to jump • Right-click to edit/unpin`
                    }, {
                        padding: isCompactStar ? '2px 8px' : '2px 7px',
                        fontSize: '12px',
                        lineHeight: '1.2',
                        flexShrink: '0',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        color: isCompactStar ? '#ffd700' : ''
                    }, [
                        el('span', { text: bin.icon }),
                        isCompactStar
                        ? null
                        : el('span', { text: bin.group }, { fontSize: '10.5px', color: '#ccc', maxWidth: '72px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' })
                    ]);

                    slot.addEventListener('dragover', e => {
                        if (!dragPayload || dragPayload.kind !== 'preset') return;
                        e.preventDefault();
                        slot.style.borderColor = '#7ee87e';
                        slot.style.backgroundColor = '#1c3320';
                        slot.style.boxShadow = '0 0 8px rgba(126, 232, 126, 0.6)';
                    });
                    slot.addEventListener('dragleave', () => {
                        slot.style.borderColor = '';
                        slot.style.backgroundColor = '';
                        slot.style.boxShadow = '';
                    });
                    slot.addEventListener('drop', e => {
                        e.preventDefault();
                        slot.style.borderColor = '';
                        slot.style.backgroundColor = '';
                        slot.style.boxShadow = '';
                        if (!dragPayload || dragPayload.kind !== 'preset') return;
                        const fromIdx = dragPayload.index;
                        clearDropIndicator();
                        dragPayload = null;
                        movePresetTo(fromIdx, bin.group, null);
                        slot.style.borderColor = '#7ee87e';
                        setTimeout(() => { slot.style.borderColor = ''; }, 450);
                    });

                    slot.addEventListener('click', () => {
                        const nextMeta = Storage.getPresetGroups();
                        if (nextMeta.collapsed[bin.group]) {
                            nextMeta.collapsed[bin.group] = false;
                            Storage.setPresetGroups(nextMeta);
                            renderPresetList();
                        }
                        const targetEl = Array.from(presetListBox.querySelectorAll('[data-group-name]'))
                        .find(node => node.dataset.groupName === bin.group);
                        if (targetEl) {
                            targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }
                    });
                    slot.addEventListener('contextmenu', e => {
                        e.preventDefault();
                        e.stopPropagation();
                        openPinBinDialog(idx);
                    });

                    binBar.appendChild(slot);
                });

                const unpinnedCount = meta.order.filter(g => !seen.has(g)).length;
                const rightBarControls = el('div', {}, {
                    display: 'inline-flex', alignItems: 'center', gap: '5px', marginLeft: 'auto', flexShrink: '0'
                });
                if (validBins.length < 6 && unpinnedCount > 0) {
                    const addBinBtn = el('button', {
                        type: 'button',
                        className: 'tp-btn',
                        text: '+ Pin',
                        title: 'Pin a group slot to this quick-sort bar'
                    }, {
                        padding: '2px 6px', fontSize: '10.5px', color: '#8ecae6', flexShrink: '0'
                    });
                    addBinBtn.addEventListener('click', () => openPinBinDialog(null));
                    rightBarControls.appendChild(addBinBtn);
                }
                Object.assign(addGroupBtn.style, {
                    padding: '2px 7px', fontSize: '10.5px', color: '#8ecae6', flexShrink: '0'
                });
                rightBarControls.appendChild(addGroupBtn);
                binBar.appendChild(rightBarControls);
            };

            const syncGroupSelectOptions = () => {
                const prevVal = groupSelect.value;
                const { order } = Storage.getPresetGroups();
                groupSelect.innerHTML = '';
                order.forEach(gName => {
                    groupSelect.appendChild(el('option', { value: gName, text: gName === 'Favorites' ? '★ Favorites' : gName }));
                });
                if (prevVal && order.includes(prevVal)) groupSelect.value = prevVal;
                else groupSelect.value = order.includes('General') ? 'General' : order[0];
            };

            nameInput.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    savePresetBtn.click();
                }
            });

            addGroupBtn.addEventListener('click', () => {
                const { dialog: grpDlg, close: closeGrp } = createSubDialog({
                    title: 'New Preset Group',
                    titleColor: '#8ecae6',
                    borderColor: '#3a7bd5',
                    width: '340px'
                });
                const grpInp = el('input', { type: 'text', className: 'tp-input', placeholder: 'e.g. Works in Progress, Ranked, Holiday' }, { width: '100%' });
                const cancelGrpBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
                const createGrpBtn = el('button', { className: 'tp-btn tp-btn-primary', text: 'Create' });
                const submitGroup = () => {
                    const clean = grpInp.value.trim();
                    if (!clean) return;
                    const meta = Storage.getPresetGroups();
                    if (!meta.order.some(g => g.toLowerCase() === clean.toLowerCase())) {
                        meta.order.push(clean);
                        Storage.setPresetGroups(meta);
                    }
                    syncGroupSelectOptions();
                    groupSelect.value = meta.order.find(g => g.toLowerCase() === clean.toLowerCase()) || clean;
                    closeGrp('create');
                    renderPresetList();
                };
                cancelGrpBtn.addEventListener('click', () => closeGrp('cancel'));
                createGrpBtn.addEventListener('click', submitGroup);
                grpInp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitGroup(); } });
                grpDlg.append(grpInp, el('div', {}, { display: 'flex', justifyContent: 'flex-end', gap: '8px' }, [cancelGrpBtn, createGrpBtn]));
                grpInp.focus();
            });

            let dragPayload = null;
            const dropIndicator = el('div', {}, {
                height: '0px',
                borderTop: '2px solid #ffd700',
                boxShadow: '0 0 6px rgba(255, 215, 0, 0.9)',
                pointerEvents: 'none',
                position: 'relative',
                zIndex: '5'
            });
            const clearDropIndicator = () => dropIndicator.remove();

            const movePresetTo = (fromIdx, targetGroup, beforeGlobalIdx = null) => {
                const list = Storage.getPresets();
                if (fromIdx < 0 || fromIdx >= list.length) return;
                const [moved] = list.splice(fromIdx, 1);
                moved.group = targetGroup;
                if (beforeGlobalIdx === null) {
                    list.push(moved);
                } else {
                    const adjusted = beforeGlobalIdx > fromIdx ? beforeGlobalIdx - 1 : beforeGlobalIdx;
                    list.splice(Math.max(0, Math.min(list.length, adjusted)), 0, moved);
                }
                Storage.setPresets(list);
                renderPresetList();
            };

            const moveGroupTo = (fromGroup, beforeGroup = null) => {
                if (!fromGroup || fromGroup === beforeGroup) return;
                const meta = Storage.getPresetGroups();
                const fromPos = meta.order.indexOf(fromGroup);
                if (fromPos < 0) return;
                meta.order.splice(fromPos, 1);
                if (beforeGroup === null) {
                    meta.order.push(fromGroup);
                } else {
                    const toPos = meta.order.indexOf(beforeGroup);
                    if (toPos < 0) meta.order.push(fromGroup);
                    else meta.order.splice(toPos, 0, fromGroup);
                }
                Storage.setPresetGroups(meta);
                syncGroupSelectOptions();
                renderPresetList();
            };
            const renderPresetList = () => {
                const list = Storage.getPresets();
                const meta = Storage.getPresetGroups();
                let metaChanged = false;

                list.forEach(p => {
                    const g = p.group || 'General';
                    if (!meta.order.includes(g)) {
                        meta.order.push(g);
                        metaChanged = true;
                    }
                });
                if (metaChanged) Storage.setPresetGroups(meta);
                syncGroupSelectOptions();
                renderBinBar();

                presetListBox.innerHTML = '';

                const sampleGroupName = Config.SAMPLE_GROUP_NAME || 'Samples';
                const samplesHidden = Storage.isSamplesHidden();
                const isSampleShadowed = item => Storage.isSamplePresetShadowed(item, list);

                meta.order.forEach(groupName => {
                    const isFavGroup = groupName === 'Favorites';
                    const isGeneralGroup = groupName === 'General';
                    const isSampleGroup = groupName === sampleGroupName;
                    if (isSampleGroup && samplesHidden) return;

                    const isCollapsed = Boolean(meta.collapsed[groupName]);
                    const groupItems = list.map((item, globalIdx) => ({ item, globalIdx }))
                    .filter(({ item }) => (item.group || 'General') === groupName && !isSampleShadowed(item));
                    if (isSampleGroup && groupItems.length === 0) return;

                    const groupDragHandle = el('span', { text: '⋮⋮', title: 'Drag to reorder group' }, {
                        color: '#777', fontSize: '12px', cursor: 'grab', userSelect: 'none', paddingRight: '2px'
                    });
                    const chevronSpan = el('span', { text: isCollapsed ? '▸' : '▾' }, {
                        fontSize: '11px', color: isFavGroup ? '#ffd700' : '#aaa', width: '10px', textAlign: 'center'
                    });
                    const groupTitleSpan = el('strong', {
                        text: isFavGroup ? '★ Favorites' : groupName,
                        title: isFavGroup || isGeneralGroup || isSampleGroup ? 'Click to collapse/expand' : 'Click to collapse/expand • Double-click to rename'
                    }, {
                        fontSize: '11.5px', color: isFavGroup ? '#ffd700' : '#d5dae6', flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                    });
                    const countBadge = el('span', { text: String(groupItems.length) }, {
                        fontSize: '10px', fontWeight: '700', color: '#9aa2b8', backgroundColor: '#14161c',
                        border: '1px solid #303440', borderRadius: '9px', padding: '0 6px', lineHeight: '1.4'
                    });

                    const groupHeader = el('div', { draggable: true }, {
                        display: 'flex', alignItems: 'center', gap: '6px',
                        backgroundColor: isFavGroup ? '#262215' : '#22252e',
                        border: '1px solid ' + (isFavGroup ? '#6e5a24' : '#3a3e4a'),
                        borderRadius: isCollapsed || groupItems.length === 0 ? '5px' : '5px 5px 0 0',
                        padding: '5px 8px', cursor: 'pointer', userSelect: 'none'
                    }, [groupDragHandle, chevronSpan, groupTitleSpan, countBadge]);
                    if (isSampleGroup) {
                        const hideSamplesBtn = el('button', { text: '✕', title: 'Hide Samples group (can be restored anytime below)' }, {
                            background: 'transparent', border: '1px solid transparent', borderRadius: '4px',
                            color: '#777', fontSize: '11px', fontWeight: '700', cursor: 'pointer', padding: '1px 5px',
                            transition: 'all 0.12s ease'
                        });
                        hideSamplesBtn.addEventListener('mouseenter', () => { hideSamplesBtn.style.color = '#8ecae6'; });
                        hideSamplesBtn.addEventListener('mouseleave', () => { hideSamplesBtn.style.color = '#777'; });
                        hideSamplesBtn.addEventListener('click', e => {
                            e.stopPropagation();
                            Storage.setSamplesHidden(true);
                            renderPresetList();
                        });
                        groupHeader.appendChild(hideSamplesBtn);
                    } else if (!isFavGroup && !isGeneralGroup) {
                        const startGroupRename = () => {
                            const inp = el('input', { type: 'text', value: groupName, className: 'tp-input' }, {
                                flex: '1', padding: '1px 5px', fontSize: '11.5px', borderColor: '#ffd700'
                            });
                            let finished = false;
                            const finishRename = save => {
                                if (finished) return;
                                finished = true;
                                const nextName = inp.value.trim();
                                const nextMeta = Storage.getPresetGroups();
                                if (save && nextName && nextName !== groupName && !nextMeta.order.some(g => g.toLowerCase() === nextName.toLowerCase())) {
                                    nextMeta.order = nextMeta.order.map(g => (g === groupName ? nextName : g));
                                    if (groupName in nextMeta.collapsed) {
                                        nextMeta.collapsed[nextName] = nextMeta.collapsed[groupName];
                                        delete nextMeta.collapsed[groupName];
                                    }
                                    Storage.setPresetGroups(nextMeta);
                                    const updatedList = Storage.getPresets().map(p => (p.group === groupName ? { ...p, group: nextName } : p));
                                    Storage.setPresets(updatedList);
                                }
                                renderPresetList();
                            };
                            inp.addEventListener('click', ev => ev.stopPropagation());
                            inp.addEventListener('keydown', ev => {
                                if (ev.key === 'Enter') { ev.preventDefault(); finishRename(true); }
                                else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finishRename(false); }
                            });
                            inp.addEventListener('blur', () => finishRename(true));
                            groupHeader.draggable = false;
                            groupTitleSpan.replaceWith(inp);
                            inp.focus();
                            inp.select();
                        };

                        const renameGrpBtn = el('button', { text: '📝', title: 'Rename group' }, {
                            background: 'transparent', border: 'none', color: '#888', fontSize: '11px', cursor: 'pointer', padding: '0 3px', opacity: '0.75'
                        });
                        renameGrpBtn.addEventListener('mouseenter', () => { renameGrpBtn.style.opacity = '1'; });
                        renameGrpBtn.addEventListener('mouseleave', () => { renameGrpBtn.style.opacity = '0.75'; });
                        renameGrpBtn.addEventListener('click', e => {
                            e.stopPropagation();
                            startGroupRename();
                        });

                        let armedGrpDelete = false;
                        let disarmGrpTimer = null;
                        const delGrpBtn = el('button', { text: '✕', title: 'Delete group (moves presets to General)' }, {
                            background: 'transparent', border: '1px solid transparent', borderRadius: '4px',
                            color: '#777', fontSize: '11px', fontWeight: '700', cursor: 'pointer', padding: '1px 5px',
                            transition: 'all 0.12s ease'
                        });
                        const resetGrpDeleteBtn = () => {
                            armedGrpDelete = false;
                            if (disarmGrpTimer) { clearTimeout(disarmGrpTimer); disarmGrpTimer = null; }
                            delGrpBtn.textContent = '✕';
                            delGrpBtn.title = 'Delete group (moves presets to General)';
                            delGrpBtn.style.background = 'transparent';
                            delGrpBtn.style.borderColor = 'transparent';
                            delGrpBtn.style.color = '#777';
                        };
                        delGrpBtn.addEventListener('mouseenter', () => { if (!armedGrpDelete) delGrpBtn.style.color = '#ff8080'; });
                        delGrpBtn.addEventListener('mouseleave', () => { if (!armedGrpDelete) delGrpBtn.style.color = '#777'; });
                        delGrpBtn.addEventListener('click', e => {
                            e.stopPropagation();
                            if (groupItems.length > 0 && !armedGrpDelete) {
                                armedGrpDelete = true;
                                delGrpBtn.textContent = 'Delete?';
                                delGrpBtn.title = `Click again to delete group and move ${groupItems.length} preset${groupItems.length === 1 ? '' : 's'} to General`;
                                delGrpBtn.style.background = '#5e1616';
                                delGrpBtn.style.borderColor = '#d9534f';
                                delGrpBtn.style.color = '#fff';
                                disarmGrpTimer = setTimeout(resetGrpDeleteBtn, 2500);
                                return;
                            }
                            if (disarmGrpTimer) clearTimeout(disarmGrpTimer);
                            const updatedList = Storage.getPresets().map(p => (p.group === groupName ? { ...p, group: 'General' } : p));
                            Storage.setPresets(updatedList);
                            const nextMeta = Storage.getPresetGroups();
                            nextMeta.order = nextMeta.order.filter(g => g !== groupName);
                            delete nextMeta.collapsed[groupName];
                            Storage.setPresetGroups(nextMeta);
                            renderPresetList();
                        });

                        groupHeader.insertBefore(renameGrpBtn, groupTitleSpan);
                        groupHeader.appendChild(delGrpBtn);
                        groupTitleSpan.title = 'Click to collapse/expand • Double-click or right-click to rename';
                        groupTitleSpan.addEventListener('dblclick', e => {
                            e.stopPropagation();
                            startGroupRename();
                        });
                        groupHeader.addEventListener('contextmenu', e => {
                            if (e.target.closest('button, input')) return;
                            e.preventDefault();
                            e.stopPropagation();
                            startGroupRename();
                        });
                    }

                    let headerClickTimer = null;
                    groupHeader.addEventListener('click', e => {
                        if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
                        if (e.detail >= 2) {
                            if (headerClickTimer) {
                                clearTimeout(headerClickTimer);
                                headerClickTimer = null;
                            }
                            return;
                        }
                        if (headerClickTimer) clearTimeout(headerClickTimer);
                        headerClickTimer = setTimeout(() => {
                            headerClickTimer = null;
                            const nextMeta = Storage.getPresetGroups();
                            nextMeta.collapsed[groupName] = !nextMeta.collapsed[groupName];
                            Storage.setPresetGroups(nextMeta);
                            renderPresetList();
                        }, 190);
                    });

                    const groupContainer = el('div', { 'data-group-name': groupName }, { display: 'flex', flexDirection: 'column' }, [groupHeader]);

                    groupHeader.addEventListener('dragstart', e => {
                        dragPayload = { kind: 'group', groupName };
                        groupContainer.style.opacity = '0.45';
                        if (e.dataTransfer) {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', 'group:' + groupName);
                        }
                    });
                    groupHeader.addEventListener('dragend', () => {
                        clearDropIndicator();
                        dragPayload = null;
                        groupContainer.style.opacity = '1';
                    });

                    groupHeader.addEventListener('dragover', e => {
                        if (!dragPayload) return;
                        e.preventDefault();
                        if (dragPayload.kind === 'group') {
                            if (dragPayload.groupName === groupName) { clearDropIndicator(); return; }
                            const rect = groupHeader.getBoundingClientRect();
                            const after = e.clientY >= rect.top + rect.height / 2;
                            if (after) groupContainer.after(dropIndicator);
                            else presetListBox.insertBefore(dropIndicator, groupContainer);
                            dropIndicator.dataset.dropMode = 'group';
                            dropIndicator.dataset.targetGroup = after ? (meta.order[meta.order.indexOf(groupName) + 1] || 'END') : groupName;
                        } else if (dragPayload.kind === 'preset') {
                            groupHeader.style.borderColor = '#7ee87e';
                        }
                    });
                    groupHeader.addEventListener('dragleave', () => {
                        groupHeader.style.borderColor = isFavGroup ? '#6e5a24' : '#3a3e4a';
                    });
                    groupHeader.addEventListener('drop', e => {
                        e.preventDefault();
                        groupHeader.style.borderColor = isFavGroup ? '#6e5a24' : '#3a3e4a';
                        const activeDrag = dragPayload;
                        const targetGrp = dropIndicator.dataset.targetGroup;
                        clearDropIndicator();
                        dragPayload = null;
                        if (!activeDrag) return;
                        if (activeDrag.kind === 'group') {
                            moveGroupTo(activeDrag.groupName, targetGrp === 'END' ? null : targetGrp);
                        } else if (activeDrag.kind === 'preset') {
                            movePresetTo(activeDrag.index, groupName, null);
                        }
                    });
                    if (!isCollapsed && groupItems.length > 0) {
                        const rowsWrap = el('div', {}, { display: 'flex', flexDirection: 'column' });

                        rowsWrap.addEventListener('dragover', e => {
                            if (!dragPayload || dragPayload.kind !== 'preset') return;
                            e.preventDefault();
                            const rows = Array.from(rowsWrap.querySelectorAll('[data-preset-row="true"]'));
                            let insertBeforeEl = null;
                            let targetGlobalIdx = null;
                            for (const r of rows) {
                                const rect = r.getBoundingClientRect();
                                if (e.clientY < rect.top + rect.height / 2) {
                                    insertBeforeEl = r;
                                    targetGlobalIdx = Number(r.dataset.globalIdx);
                                    break;
                                }
                            }
                            dropIndicator.dataset.dropMode = 'preset';
                            dropIndicator.dataset.targetGroup = groupName;
                            dropIndicator.dataset.beforeGlobalIdx = targetGlobalIdx === null ? '' : String(targetGlobalIdx);
                            if (insertBeforeEl) rowsWrap.insertBefore(dropIndicator, insertBeforeEl);
                            else rowsWrap.appendChild(dropIndicator);
                        });

                        rowsWrap.addEventListener('drop', e => {
                            if (!dragPayload || dragPayload.kind !== 'preset') return;
                            e.preventDefault();
                            const fromIdx = dragPayload.index;
                            const rawBefore = dropIndicator.dataset.beforeGlobalIdx;
                            const beforeIdx = rawBefore === '' || rawBefore === undefined ? null : Number(rawBefore);
                            clearDropIndicator();
                            dragPayload = null;
                            movePresetTo(fromIdx, groupName, beforeIdx);
                        });

                        groupItems.forEach(({ item, globalIdx }, localIdx) => {
                            const isSampleItem = Boolean(item.sampleId);
                            const isStarred = (item.group || 'General') === 'Favorites';
                            const dragHandle = el('span', {
                                text: isSampleItem ? '•' : '⋮⋮',
                                title: isSampleItem ? 'Built-in sample preset' : 'Drag to reorder or move to another group'
                            }, {
                                color: '#666', fontSize: '12px', cursor: isSampleItem ? 'default' : 'grab', userSelect: 'none', paddingRight: '2px', lineHeight: '1'
                            });

                            const starBtn = el('button', {
                                type: 'button',
                                text: isStarred ? '★' : '☆',
                                title: isStarred ? 'Remove from Favorites' : 'Promote to ★ Favorites'
                            }, {
                                background: 'transparent', border: 'none',
                                color: isStarred ? '#ffd700' : '#777',
                                fontSize: '13px', lineHeight: '1', cursor: 'pointer', padding: '1px 3px'
                            });
                            starBtn.addEventListener('click', e => {
                                e.stopPropagation();
                                const updated = Storage.getPresets();
                                if (!updated[globalIdx]) return;
                                if (isSampleItem) {
                                    const copyEntry = {
                                        name: item.name,
                                        code: item.code,
                                        group: 'Favorites',
                                        fromSampleId: item.sampleId,
                                        ...(item.customTilesUrl ? { customTilesUrl: item.customTilesUrl } : {})
                                    };
                                    updated.push(copyEntry);
                                    Storage.setPresets(updated);
                                    renderPresetList();
                                    return;
                                }
                                updated[globalIdx].group = isStarred ? 'General' : 'Favorites';
                                const [promoted] = updated.splice(globalIdx, 1);
                                updated.push(promoted);
                                Storage.setPresets(updated);
                                renderPresetList();
                            });

                            const nameSpan = el('span', { text: item.name, title: 'Double-click to rename' }, {
                                fontSize: '12px', color: '#eee', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1', cursor: 'text'
                            });

                            const renameBtn = el('button', { text: '📝', title: 'Rename preset' }, {
                                background: 'transparent', border: 'none', borderRadius: '4px', padding: '3px 4px',
                                fontSize: '11px', lineHeight: '1', cursor: 'pointer', opacity: '0.72'
                            });
                            nameSpan.addEventListener('dblclick', () => renameBtn.click());
                            renameBtn.addEventListener('click', () => {
                                const renameInput = el('input', { type: 'text', value: item.name }, {
                                    flex: '1', minWidth: '0', padding: '2px 4px 2px 6px', fontSize: '12px',
                                    background: 'transparent', border: 'none', outline: 'none', color: '#fff'
                                });
                                const cancelEditBtn = el('button', { type: 'button', text: '✕', title: 'Cancel' }, {
                                    background: 'transparent', border: 'none', color: '#999', padding: '0 6px', fontSize: '11px', cursor: 'pointer'
                                });
                                const editBox = el('div', {}, {
                                    flex: '1', minWidth: '0', display: 'flex', alignItems: 'center',
                                    backgroundColor: '#151515', border: '1px solid #ffd700', borderRadius: '4px'
                                }, [renameInput, cancelEditBtn]);

                                let done = false;
                                const commitRename = async save => {
                                    if (done) return;
                                    done = true;
                                    const nextName = renameInput.value.trim();
                                    if (save && nextName && nextName !== item.name) {
                                        const updated = Storage.getPresets();
                                        const conflictIdx = updated.findIndex((p, pIdx) => !p.sampleId && pIdx !== globalIdx && p.name.toLowerCase() === nextName.toLowerCase());
                                        if (conflictIdx >= 0) {
                                            const existingNames = new Set(updated.filter(p => !p.sampleId).map(p => p.name.toLowerCase()));
                                            const choice = await openDuplicatePresetDialog(updated[conflictIdx].name, existingNames);
                                            if (choice.action === 'cancel') { renderPresetList(); return; }
                                            if (updated[globalIdx]) {
                                                updated[globalIdx].name = choice.name;
                                                if (choice.action === 'overwrite') updated.splice(conflictIdx, 1);
                                                Storage.setPresets(updated);
                                            }
                                        } else if (updated[globalIdx]) {
                                            updated[globalIdx].name = nextName;
                                            Storage.setPresets(updated);
                                        }
                                    }
                                    renderPresetList();
                                };
                                cancelEditBtn.addEventListener('mousedown', ev => { ev.preventDefault(); commitRename(false); });
                                renameInput.addEventListener('keydown', ev => {
                                    if (ev.key === 'Enter') { ev.preventDefault(); commitRename(true); }
                                    else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); commitRename(false); }
                                });
                                renameInput.addEventListener('blur', () => commitRename(true));
                                row.draggable = false;
                                renameBtn.style.display = 'none';
                                nameSpan.replaceWith(editBox);
                                renameInput.focus();
                                renameInput.select();
                            });
                            const shrinkToCursorAndRun = (e, cb) => {
                                const rect = row.getBoundingClientRect();
                                const cx = e?.clientX ?? (rect.left + rect.width / 2);
                                const cy = e?.clientY ?? (rect.top + rect.height / 2);
                                const ox = Math.max(0, Math.min(rect.width, cx - rect.left));
                                const oy = Math.max(0, Math.min(rect.height, cy - rect.top));
                                const flyer = row.cloneNode(true);
                                Object.assign(flyer.style, {
                                    position: 'fixed', left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px',
                                    margin: '0', boxSizing: 'border-box', border: '2px solid #7ee87e', borderRadius: '6px',
                                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.75)', zIndex: '10008', transformOrigin: ox + 'px ' + oy + 'px'
                                });
                                document.body.appendChild(flyer);
                                flyer.classList.add('tp-dialog-shrinking');
                                document.body.classList.add('tp-stamp-cursor-lock');
                                close('stamp');
                                if (cb) cb();
                                setTimeout(() => {
                                    flyer.remove();
                                    const ring = el('div', { className: 'tp-stamp-pop-ring' }, { left: cx + 'px', top: cy + 'px' });
                                    document.body.appendChild(ring);
                                    setTimeout(() => { ring.remove(); document.body.classList.remove('tp-stamp-cursor-lock'); }, 340);
                                }, 250);
                            };

                            const triggerCategoryImport = e => {
                                if (!onEnterStampMode) return;
                                shrinkToCursorAndRun(e, () => onEnterStampMode({ kind: 'preset', name: item.name, code: item.code }));
                            };

                            const useBtn = el('button', {
                                className: 'tp-btn tp-btn-green', text: 'Load',
                                title: 'Load full preset • Shift + Click to clone specific categories'
                            }, { padding: '3px 8px', fontSize: '11px', borderRadius: '4px 0 0 4px' });
                            useBtn.addEventListener('click', async e => {
                                if (e.shiftKey) { triggerCategoryImport(e); return; }
                                const hadEdits = State.isAnythingModified();
                                const res = await applyMixShareCode(item.code, null, item.name);
                                if (!res.ok) {
                                    statusMsg.style.color = '#ff8080';
                                    statusMsg.style.display = 'block';
                                    statusMsg.textContent = res.error;
                                } else {
                                    close('loaded');
                                    if (onNotice) {
                                        const msg = res.warnings.length > 0
                                        ? res.warnings.join(' ')
                                        : (hadEdits ? 'Loaded preset "' + item.name + '" — press ↶ or Ctrl+Z anytime to undo.' : '');
                                        if (msg) onNotice(msg);
                                    }
                                    if (onApplied) await onApplied();
                                }
                            });
                            const presetStampSvg = (() => {
                                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                                const svg = document.createElementNS(ns, 'svg');
                                svg.setAttribute('width', '12');
                                svg.setAttribute('height', '12');
                                svg.setAttribute('viewBox', '0 0 16 16');
                                svg.style.display = 'block';
                                svg.innerHTML = '<g transform="rotate(90 8 8)"><path fill="currentColor" d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z"/></g>';
                                return svg;
                            })();

                            const importCatBtn = el('button', {
                                className: 'tp-btn', title: 'Clone specific categories/tiles from this preset onto your mix'
                            }, {
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '3px 6px',
                                color: '#8ce68c', backgroundColor: '#1f4222', borderColor: '#4c8c44',
                                borderRadius: '0 4px 4px 0', marginLeft: '-1px'
                            }, [presetStampSvg]);
                            importCatBtn.addEventListener('click', e => triggerCategoryImport(e));

                            const overwriteBtn = el('button', {
                                className: 'tp-btn', text: '💾', title: 'Overwrite this preset with your current mix'
                            }, { padding: '3px 6px', fontSize: '11px', lineHeight: '1', backgroundColor: '#3a1a1a', borderColor: '#8a3232' });
                            overwriteBtn.addEventListener('click', () => savePresetByName(item.name, false, item.group || 'General'));

                            const persistUpgradedPresetCode = async () => {
                                if (item.sampleId || !item.customTilesUrl) return item.code;
                                const upgraded = await ShareCodec.withEmbeddedName(item.code, item.name, item.customTilesUrl);
                                if (upgraded !== item.code) {
                                    item.code = upgraded;
                                    const all = Storage.getPresets();
                                    if (all[globalIdx]) {
                                        all[globalIdx].code = upgraded;
                                        Storage.setPresets(all);
                                    }
                                }
                                return item.code;
                            };

                            const cpBtn = el('button', {
                                className: 'tp-btn', text: '📋', title: 'Copy share code to clipboard'
                            }, { padding: '3px 6px', fontSize: '11px', lineHeight: '1' });
                            cpBtn.addEventListener('click', async () => {
                                try {
                                    const baseCode = await persistUpgradedPresetCode();
                                    const codeToCopy = await ShareCodec.withEmbeddedName(baseCode, includeNameInLink ? item.name : '', item.customTilesUrl);
                                    await navigator.clipboard.writeText(codeToCopy);
                                    cpBtn.textContent = '✓';
                                    cpBtn.style.color = '#8ce68c';
                                    setTimeout(() => { cpBtn.textContent = '📋'; cpBtn.style.color = ''; }, 1200);
                                } catch (_) {}
                            });

                            const linkBtn = el('button', {
                                className: 'tp-btn', text: '🔗', title: 'Copy clickable share URL to clipboard'
                            }, { padding: '3px 6px', fontSize: '11px', lineHeight: '1', color: '#8ecae6' });
                            linkBtn.addEventListener('click', async () => {
                                try {
                                    const baseCode = await persistUpgradedPresetCode();
                                    const url = await buildShareUrl(baseCode, item.name, item.customTilesUrl);
                                    await navigator.clipboard.writeText(url);
                                    linkBtn.textContent = '✓';
                                    linkBtn.style.color = '#8ce68c';
                                    setTimeout(() => { linkBtn.textContent = '🔗'; linkBtn.style.color = '#8ecae6'; }, 1200);
                                } catch (_) {}
                            });

                            let armedDelete = false;
                            let disarmTimer = null;
                            const delBtn = el('button', { text: 'X', title: 'Delete preset' }, {
                                background: 'transparent', color: '#888', border: '1px solid transparent',
                                borderRadius: '4px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', padding: '2px 5px',
                                transition: 'all 0.12s ease'
                            });
                            const resetDeleteBtn = () => {
                                armedDelete = false;
                                if (disarmTimer) { clearTimeout(disarmTimer); disarmTimer = null; }
                                delBtn.textContent = 'X';
                                delBtn.title = 'Delete preset';
                                delBtn.style.background = 'transparent';
                                delBtn.style.borderColor = 'transparent';
                                delBtn.style.color = '#888';
                            };
                            delBtn.addEventListener('mouseenter', () => { if (!armedDelete) delBtn.style.color = '#ff8080'; });
                            delBtn.addEventListener('mouseleave', () => { if (!armedDelete) delBtn.style.color = '#888'; });
                            delBtn.addEventListener('click', e => {
                                e.stopPropagation();
                                if (!armedDelete) {
                                    armedDelete = true;
                                    delBtn.textContent = 'Delete?';
                                    delBtn.title = 'Click again to permanently delete';
                                    delBtn.style.background = '#5e1616';
                                    delBtn.style.borderColor = '#d9534f';
                                    delBtn.style.color = '#fff';
                                    disarmTimer = setTimeout(resetDeleteBtn, 2500);
                                    return;
                                }
                                if (disarmTimer) clearTimeout(disarmTimer);
                                const updated = Storage.getPresets();
                                updated.splice(globalIdx, 1);
                                Storage.setPresets(updated);
                                renderPresetList();
                            });

                            if (isSampleItem) nameSpan.title = 'Built-in sample preset';
                            const row = el('div', {
                                draggable: !isSampleItem,
                                'data-preset-row': 'true',
                                'data-global-idx': String(globalIdx)
                            }, {
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '5px',
                                backgroundColor: '#191919', border: '1px solid #333', borderTop: 'none',
                                borderRadius: localIdx === groupItems.length - 1 ? '0 0 5px 5px' : '0',
                                padding: '5px 8px'
                            }, [
                                dragHandle,
                                starBtn,
                                isSampleItem ? null : renameBtn,
                                nameSpan,
                                el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px', flexShrink: '0' }, [
                                    isSampleItem ? null : overwriteBtn,
                                    cpBtn,
                                    linkBtn,
                                    el('div', {}, { display: 'inline-flex', alignItems: 'stretch' }, [useBtn, importCatBtn]),
                                    isSampleItem ? null : el('div', {}, { width: '1px', height: '14px', backgroundColor: '#343741', margin: '0 1px' }),
                                    isSampleItem ? null : delBtn
                                ])
                            ]);
                            if (!isSampleItem) {
                                row.title = 'Double-click or right-click to rename preset';
                                row.addEventListener('contextmenu', e => {
                                    if (e.target.closest('button, input')) return;
                                    e.preventDefault();
                                    e.stopPropagation();
                                    renameBtn.click();
                                });

                                row.addEventListener('dragstart', e => {
                                    e.stopPropagation();
                                    dragPayload = { kind: 'preset', index: globalIdx };
                                    row.style.opacity = '0.45';
                                    if (e.dataTransfer) {
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('text/plain', 'preset:' + globalIdx);
                                    }
                                });
                            }
                            row.addEventListener('dragend', () => {
                                clearDropIndicator();
                                dragPayload = null;
                                row.style.opacity = '1';
                            });

                            rowsWrap.appendChild(row);
                        });

                        groupContainer.appendChild(rowsWrap);
                    }

                    presetListBox.appendChild(groupContainer);
                });

                const visiblePresetsCount = list.filter(p => !(samplesHidden && (p.group || 'General') === sampleGroupName) && !isSampleShadowed(p)).length;
                if (visiblePresetsCount === 0) {
                    presetListBox.appendChild(el('div', { text: 'No saved presets yet — save one above and it will appear at the bottom of your chosen group.' }, {
                        fontSize: '11px', color: '#777', fontStyle: 'italic', textAlign: 'center', padding: '6px'
                    }));
                }

                if (samplesHidden && (Config.SAMPLE_PRESETS || []).length > 0) {
                    const showSamplesBtn = el('button', {
                        type: 'button',
                        text: '↺ Show Samples',
                        title: `Restore the ${sampleGroupName} group`
                    }, {
                        alignSelf: 'flex-end',
                        background: 'transparent',
                        border: 'none',
                        color: '#7f889e',
                        fontSize: '10.5px',
                        padding: '2px 4px',
                        cursor: 'pointer',
                        textDecoration: 'underline'
                    });
                    showSamplesBtn.addEventListener('mouseenter', () => { showSamplesBtn.style.color = '#8ecae6'; });
                    showSamplesBtn.addEventListener('mouseleave', () => { showSamplesBtn.style.color = '#7f889e'; });
                    showSamplesBtn.addEventListener('click', () => {
                        Storage.setSamplesHidden(false);
                        const nextMeta = Storage.getPresetGroups();
                        if (!nextMeta.order.includes(sampleGroupName)) nextMeta.order.push(sampleGroupName);
                        nextMeta.collapsed[sampleGroupName] = false;
                        Storage.setPresetGroups(nextMeta);
                        renderPresetList();
                    });
                    presetListBox.appendChild(showSamplesBtn);
                }
            };
            async function savePresetByName(rawName, clearInput = false, targetGroup = null) {
                const origSaveText = savePresetBtn.textContent;
                savePresetBtn.disabled = true;
                nameInput.disabled = true;
                groupSelect.disabled = true;
                statusMsg.style.display = 'none';

                let hostDone = false;
                const hostPromise = ShareCodec.hostLocalAssetsForSharing(msg => {
                    savePresetBtn.textContent = `⏳ ${msg}`;
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#ffd166';
                    statusMsg.textContent = `☁ ${msg} — please wait before closing...`;
                }).finally(() => { hostDone = true; });

                const initialList = Storage.getPresets();
                const initialDupIdx = initialList.findIndex(p => !p.sampleId && p.name.toLowerCase() === rawName.toLowerCase());
                let resolvedChoice = { action: 'new', name: rawName };
                if (initialDupIdx >= 0) {
                    const existingNames = new Set(initialList.filter(p => !p.sampleId).map(p => p.name.toLowerCase()));
                    resolvedChoice = await openDuplicatePresetDialog(initialList[initialDupIdx].name, existingNames);
                    if (resolvedChoice.action === 'cancel') {
                        hostPromise.finally(() => {
                            savePresetBtn.disabled = false;
                            nameInput.disabled = false;
                            groupSelect.disabled = false;
                            savePresetBtn.textContent = origSaveText;
                            if (statusMsg.textContent.startsWith('☁ ')) statusMsg.style.display = 'none';
                        });
                        return;
                    }
                }

                const finalName = resolvedChoice.name;
                const chosenGroup = targetGroup || groupSelect.value || 'General';

                const upsertPresetEntry = async () => {
                    const list = Storage.getPresets();
                    const matchIdx = list.findIndex(p => !p.sampleId && p.name.toLowerCase() === finalName.toLowerCase());
                    const code = await ShareCodec.encode(finalName);

                    let customTilesUrl = null;
                    if (State.basePack?.slug === Config.CUSTOM_SLUG && State.basePack.url && !State.isLocalDataUrl(State.basePack.url) && !State.isTilesModified()) {
                        customTilesUrl = State.basePack.url;
                    } else if (State.isTilesModified() || (State.basePack?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(State.basePack.url))) {
                        const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                        customTilesUrl = Storage.getCachedUrlForHash(hash);
                    }

                    const entry = customTilesUrl
                    ? { name: finalName, code, group: chosenGroup, customTilesUrl }
                    : { name: finalName, code, group: chosenGroup };

                    if (matchIdx >= 0) {
                        entry.group = list[matchIdx].group || chosenGroup;
                        list[matchIdx] = entry;
                    } else {
                        list.push(entry);
                    }
                    Storage.setPresets(list);
                };

                // Immediately save & show the preset in the list as soon as the dialog resolves
                await upsertPresetEntry();
                if (clearInput) nameInput.value = '';
                renderPresetList();

                const hostRes = await hostPromise;

                savePresetBtn.disabled = false;
                nameInput.disabled = false;
                groupSelect.disabled = false;
                savePresetBtn.textContent = origSaveText;

                if (!hostRes.ok) {
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#ffd166';
                    statusMsg.textContent = `⚠️ Saved preset without local file (${hostRes.error}).`;
                } else if (hostRes.uploadedCount > 0) {
                    // Silently upgrade the already-listed preset with the newly hosted URLs & code
                    await upsertPresetEntry();
                    renderPresetList();
                    statusMsg.style.display = 'block';
                    statusMsg.style.color = '#8ce68c';
                    statusMsg.textContent = `✓ Uploaded ${hostRes.uploadedCount} file${hostRes.uploadedCount === 1 ? '' : 's'} & updated "${finalName}".`;
                    setTimeout(() => {
                        if (statusMsg.textContent.startsWith('✓ Uploaded')) statusMsg.style.display = 'none';
                    }, 2600);
                    await refreshCurrentShareBox();
                    if (onApplied) await onApplied();
                } else if (statusMsg.textContent.startsWith('☁ ')) {
                    statusMsg.style.display = 'none';
                }
            }

            savePresetBtn.addEventListener('click', () => {
                const rawName = nameInput.value.trim() || `${State.basePack.name} Mix`;
                savePresetByName(rawName, true, groupSelect.value);
            });

            renderBinBar();
            renderPresetList();

            const presetsDeckPlate = el('div', { className: 'tp-metal-grain' }, {
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
                flex: '1',
                minHeight: '0',
                backgroundColor: '#373c49',
                backgroundImage: 'linear-gradient(170deg, #434958 0%, #353a47 52%, #2b2f3b 100%)',
                borderTop: '1px solid #8891a8',
                borderLeft: '1px solid #727b91',
                borderRight: '1px solid #181a21',
                borderBottom: '1px solid #12141a',
                borderRadius: '7px',
                padding: '9px 10px 8px 10px',
                margin: '2px -4px -2px -4px',
                boxShadow: [
                    '0 -4px 10px rgba(0, 0, 0, 0.55)',
                    '0 6px 14px rgba(0, 0, 0, 0.78)',
                    'inset 0 1px 0 rgba(255, 255, 255, 0.24)',
                    'inset 1px 0 0 rgba(255, 255, 255, 0.12)'
                ].join(', ')
            }, [
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [
                    nameInput,
                    groupSelect,
                    savePresetBtn
                ]),
                binBar,
                presetListBox
            ]);

            dialog.append(
                codesGrid,
                statusMsg,
                presetsDeckPlate
            );
            requestAnimationFrame(() => {
                if (dialog.style.position === 'fixed') return;
                const r = dialog.getBoundingClientRect();
                const nextH = Math.max(390, Math.round(r.height));
                Object.assign(dialog.style, {
                    position: 'fixed',
                    left: `${Math.round(r.left)}px`,
                    top: `${Math.round(Math.max(8, (window.innerHeight - nextH) / 2))}px`,
                    width: `${Math.round(r.width)}px`,
                    height: `${nextH}px`,
                    maxWidth: '96vw',
                    maxHeight: '92vh',
                    margin: '0'
                });
            });
        }

        function openCellsPickerSubwindow(selectionId, selectionTitle, targetCells, onSelectCallback, onRecolor = null) {
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '160px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });
            const recolorBtn = onRecolor ? (() => {
                const btn = el('button', {
                    className: 'tp-btn',
                    text: '🎨 Recolor',
                    title: 'Adjust color & tint live in workshop'
                }, { fontWeight: '600', outline: 'none' });
                UIHelpers.applyPrimaryToolKeycap(btn, { theme: 'cyan', state: 'idle' });
                return btn;
            })() : null;

            let observer;
            const { dialog, close } = createSubDialog({
                title: `Select "${selectionTitle}" from pack`,
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '780px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [recolorBtn, searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));
            if (recolorBtn) {
                recolorBtn.addEventListener('click', () => {
                    close('recolor');
                    onRecolor();
                });
            }

            const grid = el('div', {}, {
                display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
                gap: '10px', overflowY: 'auto', padding: '4px'
            });
            const emptyMsg = el('div', { text: 'No matching packs' }, {
                display: 'none', textAlign: 'center', color: '#888', fontSize: '12px', fontStyle: 'italic', padding: '20px'
            });

            const maxSubDim = selectionId === 'walls' ? 155 : (selectionId === 'powerups' ? 220 : 160);
            const previewScale = CanvasEngine.getPreviewScale(targetCells, maxSubDim, 1.5);
            const cardEntries = [];

            observer = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const card = entry.target;
                    observer.unobserve(card);

                    const pack = State.packs[Number(card.dataset.packIdx)];
                    const holder = card.querySelector('.tp-preview-holder');
                    ImageLoader.loadPackImage(pack).then(img => {
                        if (!img) {
                            holder.textContent = 'Unavailable';
                            holder.style.fontSize = '11px';
                            holder.style.color = '#777';
                            return;
                        }
                        holder.appendChild(CanvasEngine.renderCellsPreview(targetCells, img, previewScale));
                    });
                });
            }, { root: grid, rootMargin: '120px' });

            State.packs.forEach((pack, idx) => {
                const isSelected = targetCells.every(([x, y]) => State.cellAssignments[`${x},${y}`] === idx);
                const holder = el('div', { className: 'tp-preview-holder' }, {
                    minHeight: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                });
                const nameEl = el('div', { text: pack.name }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isSelected ? '#8ce68c' : '#ddd'
                });
                const item = el('div', {
                    className: `tp-picker-card${isSelected ? ' is-selected' : ''}`,
                    'data-pack-idx': String(idx)
                }, {}, [holder, nameEl]);

                item.addEventListener('click', async () => {
                    await ImageLoader.loadPackImage(pack);
                    targetCells.forEach(([x, y]) => { State.cellAssignments[`${x},${y}`] = idx; });
                    onSelectCallback();
                    close('select');
                });

                grid.appendChild(item);
                observer.observe(item);
                cardEntries.push({ el: item, nameLower: pack.name.toLowerCase() });
            });

            searchInput.addEventListener('input', () => {
                const q = searchInput.value.trim().toLowerCase();
                let visible = 0;
                cardEntries.forEach(({ el: card, nameLower }) => {
                    const match = nameLower.includes(q);
                    card.style.display = match ? 'flex' : 'none';
                    if (match) visible++;
                });
                emptyMsg.style.display = visible === 0 ? 'block' : 'none';
            });

            dialog.append(grid, emptyMsg);
            searchInput.focus();
        }

        function openExtraPickerSubwindow(pickerTitle, targetItems, isStaticExtra, onSelectCallback, onRecolor = null, scope = null) {
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '160px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });
            const recolorBtn = onRecolor ? (() => {
                const btn = el('button', {
                    className: 'tp-btn',
                    text: '🎨 Recolor',
                    title: 'Adjust color & tint live in workshop'
                }, { fontWeight: '600', outline: 'none' });
                UIHelpers.applyPrimaryToolKeycap(btn, { theme: 'cyan', state: 'idle' });
                return btn;
            })() : null;

            const isSplatsScope = (scope === 'active' || scope === 'cooldown') && targetItems.length === 1 && targetItems[0].file === 'splats.png';
            const isSingleScope = ((scope === 'active' || scope === 'cooldown') && targetItems.length === 1 && !isStaticExtra) || isSplatsScope;

            let observer;
            const { dialog, close } = createSubDialog({
                title: `Select "${pickerTitle}" From Pack`,
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '780px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }, [recolorBtn, searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));
            if (recolorBtn) {
                recolorBtn.addEventListener('click', () => {
                    close('recolor');
                    onRecolor();
                });
            }

            const applyScopedExtraSwap = async (file, newImg) => {
                const T = Config.TILE_SIZE;
                const isSplats = file === 'splats.png';
                const w = isSplats ? 840 : 5 * T;
                const h = isSplats ? 240 : T;
                const curRes = await ImageLoader.resolveExtraAssignment(file);
                const baseImg = curRes.img || await ImageLoader.loadExternalCORS(`/images/${file}`);

                const out = document.createElement('canvas');
                out.width = w;
                out.height = h;
                const outCtx = out.getContext('2d');
                if (baseImg) outCtx.drawImage(baseImg, 0, 0, w, h);

                if (isSplats) {
                    const halfH = Math.floor(h / 2);
                    if (scope === 'active') {
                        outCtx.clearRect(0, 0, w, halfH);
                        if (newImg) outCtx.drawImage(newImg, 0, 0, w, halfH, 0, 0, w, halfH);
                    } else if (scope === 'cooldown') {
                        outCtx.clearRect(0, halfH, w, h - halfH);
                        if (newImg) outCtx.drawImage(newImg, 0, halfH, w, h - halfH, 0, halfH, w, h - halfH);
                    }
                } else if (scope === 'active') {
                    outCtx.clearRect(0, 0, 4 * T, T);
                    if (newImg) outCtx.drawImage(newImg, 0, 0, 4 * T, T, 0, 0, 4 * T, T);
                } else if (scope === 'cooldown') {
                    outCtx.clearRect(4 * T, 0, T, T);
                    if (newImg) outCtx.drawImage(newImg, 4 * T, 0, T, T, 4 * T, 0, T, T);
                }

                const dataUrl = out.toDataURL('image/png');
                await ImageLoader.loadExternalCORS(dataUrl);
                State.extraAssignments[file] = dataUrl;
                State.clearExtraRecolor(file);
            };

            const grid = el('div', {}, {
                display: 'grid',
                gridTemplateColumns: targetItems.length > 1 ? 'repeat(auto-fill, minmax(220px, 1fr))' : 'repeat(auto-fill, minmax(170px, 1fr))',
                gap: '10px', overflowY: 'auto', padding: '4px'
            });
            const emptyMsg = el('div', { text: 'No matching packs' }, {
                display: 'none', textAlign: 'center', color: '#888', fontSize: '12px', fontStyle: 'italic', padding: '20px'
            });

            const cardEntries = [];
            const updateFilter = () => {
                const q = searchInput.value.trim().toLowerCase();
                let visible = 0;
                cardEntries.forEach(entry => {
                    if (!entry.available) return;
                    const match = entry.nameLower.includes(q);
                    entry.el.style.display = match ? 'flex' : 'none';
                    if (match) visible++;
                });
                emptyMsg.style.display = visible === 0 ? 'block' : 'none';
            };

            const isDefaultSelected = !isSingleScope && targetItems.every(it => State.extraAssignments[it.file] === null);
            const defaultCard = el('div', { className: `tp-picker-card${isDefaultSelected ? ' is-selected' : ''}` }, {}, [
                el('div', { text: 'No custom file' }, {
                    minHeight: '48px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px dashed #444', borderRadius: '4px', color: '#888', fontSize: '11px', fontStyle: 'italic'
                }),
                el('div', { text: 'Default (TagPro Vanilla)' }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isDefaultSelected ? '#8ce68c' : '#ddd'
                })
            ]);
            defaultCard.addEventListener('click', async () => {
                if (isSingleScope) {
                    const vanillaImg = await ImageLoader.loadExternalCORS(`/images/${targetItems[0].file}`);
                    await applyScopedExtraSwap(targetItems[0].file, vanillaImg);
                } else {
                    targetItems.forEach(it => { State.extraAssignments[it.file] = null; });
                }
                onSelectCallback();
                close('select');
            });
            grid.appendChild(defaultCard);
            cardEntries.push({ el: defaultCard, nameLower: 'default tagpro vanilla none', available: true });

            const customCard = el('div', { className: 'tp-picker-card' }, {}, [
                el('div', { text: '+ URL or .png' }, {
                    minHeight: '48px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px dashed #3a7bd5', borderRadius: '4px', color: '#8ecae6', fontSize: '11px', fontWeight: '600'
                }),
                el('div', { text: 'Custom URL / File...' }, { fontSize: '12px', fontWeight: '600', textAlign: 'center', color: '#8ecae6' })
            ]);
            customCard.addEventListener('click', async () => {
                const imported = await openCustomAssetImportDialog({
                    title: `Import Custom "${pickerTitle}"`,
                    expectedFiles: targetItems.map(it => it.file)
                });
                if (!imported) return;
                if (isSingleScope) {
                    await applyScopedExtraSwap(targetItems[0].file, imported.img);
                } else {
                    targetItems.forEach(it => { State.extraAssignments[it.file] = imported.url; State.clearExtraRecolor(it.file); });
                }
                onSelectCallback();
                close('select');
            });
            grid.appendChild(customCard);
            cardEntries.push({ el: customCard, nameLower: 'custom url local file png import', available: true });

            State.packs.forEach((pack, idx) => {
                if (pack.slug === Config.CUSTOM_SLUG) return;
                const isSelected = !isSingleScope && targetItems.every(it => State.extraAssignments[it.file] === idx);
                const row = el('div', { className: 'tp-extra-row' }, {
                    display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center', minHeight: '48px'
                });
                const nameEl = el('div', { text: pack.name }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isSelected ? '#8ce68c' : '#ddd'
                });
                const itemCard = el('div', {
                    className: `tp-picker-card${isSelected ? ' is-selected' : ''}`,
                    'data-pack-idx': String(idx)
                }, { display: 'none' }, [row, nameEl]);

                const entryRef = { el: itemCard, nameLower: pack.name.toLowerCase(), available: false };
                grid.appendChild(itemCard);
                cardEntries.push(entryRef);

                Promise.all(targetItems.map(it => ImageLoader.loadExtraImage(pack, it.file))).then(imgs => {
                    if (!imgs[0]) {
                        itemCard.remove();
                        updateFilter();
                        return;
                    }
                    entryRef.available = true;
                    if (isSplatsScope) {
                        const halfH = Math.floor(imgs[0].naturalHeight / 2);
                        const sy = scope === 'cooldown' ? halfH : 0;
                        const crop = document.createElement('canvas');
                        crop.width = imgs[0].naturalWidth;
                        crop.height = halfH;
                        crop.getContext('2d').drawImage(imgs[0], 0, sy, imgs[0].naturalWidth, halfH, 0, 0, imgs[0].naturalWidth, halfH);
                        Object.assign(crop.style, { height: '24px', width: 'auto', maxWidth: '160px', imageRendering: 'pixelated' });
                        row.appendChild(crop);
                    } else if (isStaticExtra) {
                        row.appendChild(el('img', { src: imgs[0].src }, {
                            height: '46px', width: 'auto', maxWidth: '160px', imageRendering: 'pixelated'
                        }));
                    } else if (isSingleScope) {
                        const url = imgs[0]?.src || '';
                        const cls = scope === 'cooldown' ? 'tp-mixer-anim-inactive' : 'tp-mixer-anim-active';
                        const singleDiv = el('div', { className: cls }, {
                            width: '48px', height: '48px', backgroundColor: url ? 'transparent' : '#222'
                        });
                        setSafeBgUrl(singleDiv, url);
                        row.appendChild(singleDiv);
                    } else {
                        const size = targetItems.length > 1 ? '32px' : '48px';
                        targetItems.forEach((it, i) => {
                            const url = imgs[i]?.src || '';
                            const activeDiv = el('div', { className: 'tp-mixer-anim-active' }, {
                                width: size, height: size, backgroundColor: url ? 'transparent' : '#222'
                            });
                            const inactiveDiv = el('div', { className: 'tp-mixer-anim-inactive' }, {
                                width: size, height: size, backgroundColor: url ? 'transparent' : '#222'
                            });
                            setSafeBgUrl(activeDiv, url);
                            setSafeBgUrl(inactiveDiv, url);
                            row.appendChild(el('div', {}, { display: 'flex', gap: '2px' }, [activeDiv, inactiveDiv]));
                        });
                    }

                    itemCard.addEventListener('click', async () => {
                        if (isSingleScope && imgs[0]) {
                            await applyScopedExtraSwap(targetItems[0].file, imgs[0]);
                        } else {
                            targetItems.forEach((it, i) => {
                                if (imgs[i]) State.extraAssignments[it.file] = idx;
                            });
                        }
                        onSelectCallback();
                        close('select');
                    });
                    updateFilter();
                });
            });

            searchInput.addEventListener('input', updateFilter);
            const legacyNote = targetItems.find(it => it.legacyNote)?.legacyNote;
            if (legacyNote) {
                dialog.append(el('div', { text: `ℹ️ ${legacyNote}` }, {
                    fontSize: '11px', color: '#ffd166', backgroundColor: '#2b2414',
                    border: '1px solid #6e5620', borderRadius: '4px', padding: '6px 9px', lineHeight: '1.35'
                }));
            }

            dialog.append(grid, emptyMsg);
            searchInput.focus();
        }

        async function renderPresetMiniPreview(code, fallbackUrl = null) {
            const T = Config.TILE_SIZE;
            const c = document.createElement('canvas');
            c.width = 5 * T;
            c.height = 3 * T;
            const ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = false;

            const drawMiniSheet = (tilesImg, portalImg, boostImg) => {
                for (let r = 0; r < 3; r++) {
                    for (let col = 0; col < 5; col++) {
                        ctx.drawImage(tilesImg, 13 * T, 4 * T, T, T, col * T, r * T, T, T);
                    }
                }
                const wallSpots = [, [1, 0, 2, 0],
                      , [1, 1, 0, 7],
                      , [1, 2, 6, 10]
                ];
                wallSpots.forEach(([dx, dy, sx, sy]) => {
                    ctx.drawImage(tilesImg, sx * T, sy * T, T, T, dx * T, dy * T, T, T);
                });
                ctx.drawImage(tilesImg, 14 * T, 0 * T, T, T, 2 * T, 0 * T, T, T);
                ctx.drawImage(tilesImg, 15 * T, 0 * T, T, T, 3 * T, 0 * T, T, T);
                ctx.drawImage(tilesImg, 12 * T, 0 * T, T, T, 4 * T, 0 * T, T, T);
                ctx.drawImage(tilesImg, 14 * T, 1 * T, T, T, 2 * T, 1 * T, T, T);
                ctx.drawImage(tilesImg, 15 * T, 1 * T, T, T, 3 * T, 1 * T, T, T);
                ctx.drawImage(tilesImg, 12 * T, 4 * T, T, T, 4 * T, 1 * T, T, T);
                if (boostImg) ctx.drawImage(boostImg, 0, 0, T, T, 1 * T, 2 * T, T, T);
                if (portalImg) ctx.drawImage(portalImg, 0, 0, T, T, 2 * T, 2 * T, T, T);
                ctx.drawImage(tilesImg, 14 * T, 3 * T, T, T, 3 * T, 2 * T, T, T);
                ctx.drawImage(tilesImg, 14 * T, 5 * T, T, T, 4 * T, 2 * T, T, T);
            };

            const decoded = await ShareCodec.decode(code);
            if (!decoded.ok) {
                if (fallbackUrl) {
                    const img = await ImageLoader.loadExternalCORS(fallbackUrl);
                    if (img) drawMiniSheet(img, null, null);
                }
            } else {
                const { data } = decoded;
                const slugToIdx = new Map(State.packs.map((p, i) => [p.slug, i]));
                const baseIdx = slugToIdx.get(data.b) ?? 0;
                let baseImg = (data.b === Config.CUSTOM_SLUG && data.u)
                ? await ImageLoader.loadExternalCORS(data.u)
                : null;
                if (!baseImg && State.packs[baseIdx]) {
                    baseImg = await ImageLoader.loadPackImage(State.packs[baseIdx]);
                }

                const sheet = document.createElement('canvas');
                sheet.width = Config.COLS * T;
                sheet.height = Config.ROWS * T;
                const sCtx = sheet.getContext('2d');
                sCtx.imageSmoothingEnabled = false;
                if (baseImg) sCtx.drawImage(baseImg, 0, 0, sheet.width, sheet.height);

                if (data.c && typeof data.c === 'object') {
                    for (const [slug, indices] of Object.entries(data.c)) {
                        const pIdx = slugToIdx.get(slug);
                        if (pIdx === undefined || !Array.isArray(indices)) continue;
                        const pImg = await ImageLoader.loadPackImage(State.packs[pIdx]);
                        if (!pImg) continue;
                        indices.forEach(flat => {
                            const x = flat % Config.COLS;
                            const y = Math.floor(flat / Config.COLS);
                            sCtx.clearRect(x * T, y * T, T, T);
                            sCtx.drawImage(pImg, x * T, y * T, T, T, x * T, y * T, T, T);
                        });
                    }
                }

                const expandP = (p = {}) => ({
                    hue: Number(p.h) || 0,
                    sat: p.s !== undefined ? Number(p.s) : 100,
                    bright: p.b !== undefined ? Number(p.b) : 100,
                    contrast: p.c !== undefined ? Number(p.c) : 100,
                    tintEnabled: Boolean(p.te),
                    tintColor: p.tc || '#00e5ff',
                    tintStrength: p.ts !== undefined ? Number(p.ts) : 60,
                    circleMask: Boolean(p.cm),
                    circleRadius: p.cr !== undefined ? Number(p.cr) : 19,
                    overlayMode: p.om || 'none',
                    overlayOutline: Boolean(p.oo),
                    overlayColor: p.oc || '#8c96a8',
                    overlayColors: p.ocs ? { ...p.ocs } : null,
                    overlayAlpha: p.oa !== undefined ? Number(p.oa) : 38,
                    overlayAlphas: p.oas ? { ...p.oas } : null,
                    overlayWidths: p.ows ? { ...p.ows } : null,
                    overlayDashes: p.ods ? { ...p.ods } : null,
                    overlayThickness: p.ot !== undefined ? Number(p.ot) : 1
                });
                const resolveSrc = tok => {
                    if (tok === null) return null;
                    if (tok === Config.CUSTOM_SLUG && data.u) return data.u;
                    if (typeof tok === 'string' && tok.startsWith(Config.CUSTOM_EXTRA_PREFIX)) return tok.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                    return slugToIdx.has(tok) ? slugToIdx.get(tok) : undefined;
                };

                const cellItems = [];
                if (Array.isArray(data.rc)) {
                    for (const grp of data.rc) {
                        const srcVal = resolveSrc(grp?.src);
                        if (srcVal === undefined || !Array.isArray(grp.cells)) continue;
                        const params = expandP(grp.p);
                        grp.cells.forEach(flat => {
                            const x = flat % Config.COLS;
                            const y = Math.floor(flat / Config.COLS);
                            if (x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS) {
                                cellItems.push({ x, y, source: srcVal, params });
                            }
                        });
                    }
                }
                const extraItems = [];
                if (data.re && typeof data.re === 'object') {
                    for (const [file, spec] of Object.entries(data.re)) {
                        if (file !== 'portal.png' && file !== 'speedpad.png') continue;
                        const srcVal = resolveSrc(spec?.src);
                        if (srcVal === undefined) continue;
                        extraItems.push({
                            file,
                            source: srcVal,
                            activeParams: expandP(spec.ap || spec.p || {}),
                            cooldownParams: expandP(spec.cp || spec.p || {})
                        });
                    }
                }

                const bakedExtraUrls = new Map();
                if (cellItems.length > 0 || extraItems.length > 0) {
                    const { bakedCells, bakedExtras } = await CanvasEngine.bakeRecoloredAssets({ cellItems, extraItems });
                    const cellsByUrl = new Map();
                    bakedCells.forEach(bc => {
                        let arr = cellsByUrl.get(bc.dataUrl);
                        if (!arr) { arr = []; cellsByUrl.set(bc.dataUrl, arr); }
                        arr.push([bc.x, bc.y]);
                    });
                    for (const [dataUrl, coords] of cellsByUrl.entries()) {
                        const bImg = await ImageLoader.loadExternalCORS(dataUrl);
                        if (!bImg) continue;
                        const box = CanvasEngine.getBoundingBox(coords);
                        coords.forEach(([x, y]) => {
                            sCtx.clearRect(x * T, y * T, T, T);
                            sCtx.drawImage(bImg, (x - box.minX) * T, (y - box.minY) * T, T, T, x * T, y * T, T, T);
                        });
                    }
                    for (const be of bakedExtras) bakedExtraUrls.set(be.file, be.dataUrl);
                }

                const getExtra = async file => {
                    if (bakedExtraUrls.has(file)) return ImageLoader.loadExternalCORS(bakedExtraUrls.get(file));
                    const tok = (data.e && file in data.e) ? data.e[file] : (data.b === Config.CUSTOM_SLUG && data.be ? data.be[file] : data.b);
                    if (typeof tok === 'string' && tok.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                        return ImageLoader.loadExternalCORS(tok.slice(Config.CUSTOM_EXTRA_PREFIX.length));
                    }
                    if (tok && slugToIdx.has(tok)) {
                        return ImageLoader.loadExtraImage(State.packs[slugToIdx.get(tok)], file);
                    }
                    return null;
                };

                const [portalImg, boostImg] = await Promise.all([getExtra('portal.png'), getExtra('speedpad.png')]);
                drawMiniSheet(sheet, portalImg, boostImg);
            }

            Object.assign(c.style, {
                display: 'block',
                width: '170px',
                height: '102px',
                border: '1px solid #3a3a3a',
                borderRadius: '4px',
                imageRendering: 'pixelated'
            });
            return c;
        }

        async function openPresetsVisualPickerSubwindow(onSelectPreset) {
            UIHelpers.injectStyles();
            if (!State.packs.length) {
                const texDoc = await ImageLoader.getTexturesDoc();
                State.packs = ImageLoader.discoverPacksFromPage(texDoc);
            }

            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter presets...' }, { width: '170px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });

            let observer;
            const { dialog, close } = createSubDialog({
                title: 'Browse & Apply Presets',
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '820px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }, [searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));

            const scrollBody = el('div', {}, {
                display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', padding: '4px'
            });
            const emptyMsg = el('div', { text: 'No matching presets' }, {
                display: 'none', textAlign: 'center', color: '#888', fontSize: '12px', fontStyle: 'italic', padding: '20px'
            });

            const list = Storage.getPresets();
            const meta = Storage.getPresetGroups();
            const sampleGroupName = Config.SAMPLE_GROUP_NAME || 'Samples';
            const samplesHidden = Storage.isSamplesHidden();
            const isSampleShadowed = item => Storage.isSamplePresetShadowed(item, list);

            const groupSections = [];
            observer = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const card = entry.target;
                    observer.unobserve(card);
                    const preset = list[Number(card.dataset.presetIdx)];
                    const holder = card.querySelector('.tp-preview-holder');
                    renderPresetMiniPreview(preset.code, preset.customTilesUrl).then(canvasEl => {
                        holder.appendChild(canvasEl);
                    });
                });
            }, { root: scrollBody, rootMargin: '120px' });

            const orderedGroups = [...meta.order];
            list.forEach(p => {
                const g = p.group || 'General';
                if (!orderedGroups.includes(g)) orderedGroups.push(g);
            });

            orderedGroups.forEach(groupName => {
                if (groupName === sampleGroupName && samplesHidden) return;
                if (meta.collapsed?.[groupName]) return;

                const items = list
                .map((item, idx) => ({ item, idx }))
                .filter(({ item }) => (item.group || 'General') === groupName && !isSampleShadowed(item));
                if (!items.length) return;

                const grid = el('div', {}, {
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                    gap: '10px'
                });

                const cards = [];
                items.forEach(({ item, idx }) => {
                    const holder = el('div', { className: 'tp-preview-holder' }, {
                        minHeight: '102px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                    });
                    const nameEl = el('div', { text: item.name }, {
                        fontSize: '12px', fontWeight: '600', textAlign: 'center', color: '#ddd'
                    });
                    const card = el('div', {
                        className: 'tp-picker-card',
                        'data-preset-idx': String(idx),
                        title: `Click to apply "${item.name}" to your TagPro profile`
                    }, {}, [holder, nameEl]);

                    card.addEventListener('click', async () => {
                        close('select');
                        await onSelectPreset(item);
                    });

                    grid.appendChild(card);
                    observer.observe(card);
                    cards.push({ el: card, nameLower: item.name.toLowerCase() });
                });

                const headerEl = el('div', {
                    text: groupName === 'Favorites' ? '★ Favorites' : groupName
                }, {
                    fontSize: '11.5px', fontWeight: '700',
                    color: groupName === 'Favorites' ? '#ffd700' : '#9aa2b8',
                    borderBottom: '1px solid #2e323d', paddingBottom: '4px', marginBottom: '6px'
                });

                const sectionWrap = el('div', {}, { display: 'flex', flexDirection: 'column' }, [headerEl, grid]);
                scrollBody.appendChild(sectionWrap);
                groupSections.push({ sectionWrap, cards });
            });

            searchInput.addEventListener('input', () => {
                const q = searchInput.value.trim().toLowerCase();
                let totalVisible = 0;
                groupSections.forEach(({ sectionWrap, cards }) => {
                    let groupVisible = 0;
                    cards.forEach(({ el: card, nameLower }) => {
                        const match = nameLower.includes(q);
                        card.style.display = match ? 'flex' : 'none';
                        if (match) groupVisible++;
                    });
                    sectionWrap.style.display = groupVisible > 0 ? 'flex' : 'none';
                    totalVisible += groupVisible;
                });
                emptyMsg.style.display = totalVisible === 0 ? 'block' : 'none';
            });

            dialog.append(scrollBody, emptyMsg);
            searchInput.focus();
        }

        return {
            getResetCategoryStatus,
            openResetDialog,
            gatherExportableEntries,
            executeDownload,
            openApplyExportDialog,
            openPresetsDialog,
            openPresetsVisualPickerSubwindow,
            openCellsPickerSubwindow,
            openExtraPickerSubwindow,
            openCustomAssetImportDialog,
            openBasePackPickerSubwindow,
            importPresetCategories,
            applyMixShareCode
        };


        function openBasePackPickerSubwindow(onSelectPack, { initialStampMode = false, onEnterStampMode = null } = {}) {
            let isStampToggleOn = Boolean(initialStampMode);
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '170px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });

            const makeStampSvg = () => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                const svg = document.createElementNS(ns, 'svg');
                svg.setAttribute('width', '13');
                svg.setAttribute('height', '13');
                svg.setAttribute('viewBox', '0 0 16 16');
                svg.style.verticalAlign = '-2px';
                svg.style.marginRight = '4px';
                svg.innerHTML = '<g transform="rotate(90 8 8)"><path fill="currentColor" d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z"/></g>';
                return svg;
            };

            const stampToggleLed = onEnterStampMode ? el('span', { className: 'tp-led-dot' }, { marginRight: '5px' }) : null;
            const stampToggleContent = onEnterStampMode ? el('span', {}, {
                display: 'inline-flex', alignItems: 'center', transition: 'transform 0.08s ease'
            }, [stampToggleLed, makeStampSvg(), 'Clone Mode']) : null;

            const stampToggleBtn = onEnterStampMode ? el('button', {
                type: 'button',
                className: 'tp-btn',
                title: 'Toggle Clone Mode: click a pack to stamp individual groups/tiles onto your mix'
            }, { fontWeight: '600', display: 'inline-flex', alignItems: 'center', outline: 'none' }, [stampToggleContent]) : null;

            const STAMP_CURSOR_CSS = (() => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                const svg = '<svg xmlns="' + ns + '" width="26" height="26" viewBox="0 0 16 16"><g transform="rotate(90 8 8)"><path d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z" fill="#000" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z" fill="#f2f5fc"/></g></svg>';
                return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") 7 17, crosshair';
            })();

            let observer;
            const { dialog, header, close } = createSubDialog({
                title: isStampToggleOn ? 'Select Pack to Clone From' : 'Select Base Texture Pack',
                titleColor: isStampToggleOn ? '#7ee87e' : '#ffd700',
                borderColor: isStampToggleOn ? '#4c8c44' : '#d4af37',
                width: '820px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }, [stampToggleBtn, searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));

            const syncStampToggleUI = () => {
                const titleNode = header.querySelector('strong');
                if (titleNode) {
                    titleNode.textContent = isStampToggleOn ? 'Select Pack to Clone From' : 'Select Base Texture Pack';
                    titleNode.style.color = isStampToggleOn ? '#7ee87e' : '#ffd700';
                }
                dialog.style.borderColor = isStampToggleOn ? '#4c8c44' : '#d4af37';
                grid.querySelectorAll('.tp-picker-card').forEach(c => {
                    c.style.cursor = isStampToggleOn ? STAMP_CURSOR_CSS : '';
                });
                if (stampToggleBtn) {
                    if (stampToggleLed) stampToggleLed.classList.toggle('is-green', isStampToggleOn);
                    UIHelpers.applyPrimaryToolKeycap(stampToggleBtn, {
                        theme: 'green',
                        state: isStampToggleOn ? 'active' : 'idle'
                    });
                    if (stampToggleContent) {
                        stampToggleContent.style.transform = isStampToggleOn ? 'translate(2px, 2px)' : 'translate(0, 0)';
                    }
                }
            };
            if (stampToggleBtn) {
                stampToggleBtn.addEventListener('click', () => {
                    isStampToggleOn = !isStampToggleOn;
                    syncStampToggleUI();
                });
            }

            const grid = el('div', {}, {
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: '10px',
                overflowY: 'auto',
                padding: '4px'
            });
            syncStampToggleUI();
            const emptyMsg = el('div', { text: 'No matching packs' }, {
                display: 'none', textAlign: 'center', color: '#888', fontSize: '12px', fontStyle: 'italic', padding: '20px'
            });

            const renderBaseMiniPreview = (tilesImg, portalImg, boostImg) => {
                const T = Config.TILE_SIZE;
                const c = document.createElement('canvas');
                c.width = 5 * T;
                c.height = 3 * T;
                const ctx = c.getContext('2d');
                ctx.imageSmoothingEnabled = false;

                // 1. Standard floor across entire 5x3 stage
                for (let r = 0; r < 3; r++) {
                    for (let col = 0; col < 5; col++) {
                        ctx.drawImage(tilesImg, 13 * T, 4 * T, T, T, col * T, r * T, T, T);
                    }
                }

                // 2. Connected L-corner + diagonal wall showcase (6 wall tiles)
                const wallSpots = Array.of(
                    Array.of(0, 0, 1, 0), Array.of(1, 0, 2, 0),
                    Array.of(0, 1, 0, 8), Array.of(1, 1, 0, 7),
                    Array.of(0, 2, 5, 10), Array.of(1, 2, 6, 10)
                );
                wallSpots.forEach(([dx, dy, sx, sy]) => {
                    ctx.drawImage(tilesImg, sx * T, sy * T, T, T, dx * T, dy * T, T, T);
                });

                // 3. Key gameplay elements on the right 3x3 area
                ctx.drawImage(tilesImg, 14 * T, 0 * T, T, T, 2 * T, 0 * T, T, T);
                ctx.drawImage(tilesImg, 15 * T, 0 * T, T, T, 3 * T, 0 * T, T, T);
                ctx.drawImage(tilesImg, 12 * T, 0 * T, T, T, 4 * T, 0 * T, T, T);
                ctx.drawImage(tilesImg, 14 * T, 1 * T, T, T, 2 * T, 1 * T, T, T);
                ctx.drawImage(tilesImg, 15 * T, 1 * T, T, T, 3 * T, 1 * T, T, T);
                ctx.drawImage(tilesImg, 12 * T, 4 * T, T, T, 4 * T, 1 * T, T, T);
                if (boostImg) ctx.drawImage(boostImg, 0, 0, T, T, 1 * T, 2 * T, T, T);
                if (portalImg) ctx.drawImage(portalImg, 0, 0, T, T, 2 * T, 2 * T, T, T);
                ctx.drawImage(tilesImg, 14 * T, 3 * T, T, T, 3 * T, 2 * T, T, T);
                ctx.drawImage(tilesImg, 14 * T, 5 * T, T, T, 4 * T, 2 * T, T, T);

                Object.assign(c.style, {
                    display: 'block',
                    width: '170px',
                    height: '102px',
                    border: '1px solid #3a3a3a',
                    borderRadius: '4px',
                    imageRendering: 'pixelated'
                });
                return c;
            };

            const cardEntries = [];
            observer = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (!entry.isIntersecting) return;
                    const card = entry.target;
                    observer.unobserve(card);

                    const pack = State.packs[Number(card.dataset.packIdx)];
                    const holder = card.querySelector('.tp-preview-holder');
                    Promise.all([
                        ImageLoader.loadPackImage(pack),
                        ImageLoader.loadExtraImage(pack, 'portal.png'),
                        ImageLoader.loadExtraImage(pack, 'speedpad.png')
                    ]).then(([tilesImg, portalImg, boostImg]) => {
                        if (!tilesImg) {
                            holder.textContent = 'Unavailable';
                            holder.style.fontSize = '11px';
                            holder.style.color = '#777';
                            return;
                        }
                        holder.appendChild(renderBaseMiniPreview(tilesImg, portalImg, boostImg));
                    });
                });
            }, { root: grid, rootMargin: '120px' });

            State.packs.forEach((pack, idx) => {
                const isSelected = idx === State.basePackIndex && !State.presetBaseline;
                const isCustomBase = pack.slug === Config.CUSTOM_SLUG;
                const holder = el('div', { className: 'tp-preview-holder' }, {
                    minHeight: '102px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                });
                const nameEl = el('div', { text: pack.name }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isSelected ? '#8ce68c' : '#ddd'
                });
                const subLabel = isCustomBase
                ? el('div', { text: 'Un-recolored base (strip tint)' }, {
                    fontSize: '10px', color: '#8ecae6', textAlign: 'center', lineHeight: '1.2', marginTop: '-2px'
                })
                : null;
                const card = el('div', {
                    className: `tp-picker-card${isSelected ? ' is-selected' : ''}`,
                    'data-pack-idx': String(idx)
                }, { cursor: isStampToggleOn ? STAMP_CURSOR_CSS : '' }, [holder, nameEl, subLabel]);

                const launchPackStamp = e => {
                    const rect = card.getBoundingClientRect();
                    const cx = e.clientX;
                    const cy = e.clientY;
                    const ox = Math.max(0, Math.min(rect.width, cx - rect.left));
                    const oy = Math.max(0, Math.min(rect.height, cy - rect.top));

                    const flyer = card.cloneNode(true);
                    const origCanvas = card.querySelector('canvas');
                    const clonedCanvas = flyer.querySelector('canvas');
                    if (origCanvas && clonedCanvas) {
                        clonedCanvas.getContext('2d')?.drawImage(origCanvas, 0, 0);
                    }
                    Object.assign(flyer.style, {
                        position: 'fixed',
                        left: `${rect.left}px`,
                        top: `${rect.top}px`,
                        width: `${rect.width}px`,
                        height: `${rect.height}px`,
                        margin: '0',
                        boxSizing: 'border-box',
                        border: '2px solid #7ee87e',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.75)',
                        zIndex: '10008',
                        transformOrigin: `${ox}px ${oy}px`
                    });
                    document.body.appendChild(flyer);
                    flyer.classList.add('tp-dialog-shrinking');
                    document.body.classList.add('tp-stamp-cursor-lock');

                    close('stamp');
                    onEnterStampMode({ kind: 'pack', name: pack.name, packIdx: idx });

                    setTimeout(() => {
                        flyer.remove();
                        const ring = el('div', { className: 'tp-stamp-pop-ring' }, { left: `${cx}px`, top: `${cy}px` });
                        document.body.appendChild(ring);
                        setTimeout(() => {
                            ring.remove();
                            document.body.classList.remove('tp-stamp-cursor-lock');
                        }, 340);
                    }, 250);
                };

                card.addEventListener('click', async e => {
                    if (isStampToggleOn && onEnterStampMode) {
                        launchPackStamp(e);
                        return;
                    }
                    close('select');
                    await onSelectPack(idx);
                });

                if (onEnterStampMode) {
                    card.title = 'Click to select • Right-click to clone from this pack';
                    card.addEventListener('contextmenu', e => {
                        e.preventDefault();
                        e.stopPropagation();
                        launchPackStamp(e);
                    });
                }

                grid.appendChild(card);
                observer.observe(card);
                cardEntries.push({ el: card, nameLower: pack.name.toLowerCase() });
            });

            searchInput.addEventListener('input', () => {
                const q = searchInput.value.trim().toLowerCase();
                let visible = 0;
                cardEntries.forEach(({ el: card, nameLower }) => {
                    const match = nameLower.includes(q);
                    card.style.display = match ? 'flex' : 'none';
                    if (match) visible++;
                });
                emptyMsg.style.display = visible === 0 ? 'block' : 'none';
            });

            dialog.append(grid, emptyMsg);
            searchInput.focus();
        }
    })();

    // =========================================================================
    // 12. PROFILE TAB SYNC (IMPORT & APPLY)
    // =========================================================================
    const ProfileSync = (() => {
        async function openAndMapCustomInputs() {
            const texDoc = await ImageLoader.getTexturesDoc();
            const appRoot = texDoc.querySelector('#root, main') || texDoc.body;
            const importTab = Array.from(appRoot.querySelectorAll('a, button, div, span, li'))
            .filter(node => !node.closest('#tp-mixer-backdrop, #tp-rpg-launcher-cluster') && node.textContent.trim() === 'Import Custom')
            .pop();
            if (importTab) {
                importTab.click();
                await new Promise(r => setTimeout(r, 150));
            }

            const knownLabels = new Set(['Tiles', ...Config.ALL_EXTRA_ITEMS.map(it => it.formLabel)]);
            const labelToInput = {};
            appRoot.querySelectorAll('input[type="text"], input:not([type])').forEach(inp => {
                if (inp.closest('#tp-mixer-backdrop')) return;
                let container = inp.parentElement;
                for (let i = 0; i < 2 && container && container !== appRoot; i++) {
                    const lines = (container.innerText || '').split('\n').map(l => l.trim()).filter(Boolean);
                    const matched = lines.find(l => knownLabels.has(l));
                    if (matched) {
                        labelToInput[matched] = inp;
                        break;
                    }
                    container = container.parentElement;
                }
            });

            return { appRoot, labelToInput };
        }

        async function importFromProfile({ upsertCustomTilesPack, onSynced }) {
            const { labelToInput } = await openAndMapCustomInputs();
            const labelToUrl = Object.fromEntries(
                Object.entries(labelToInput).map(([label, inp]) => [label, inp.value.trim()])
            );

            const parsePackSlug = url => (url || '').match(/\/textures\/([^/]+)\//i)?.[1]?.toLowerCase() || null;
            const tilesUrl = labelToUrl.Tiles || '';
            const tilesSlug = parsePackSlug(tilesUrl);
            const classicIdx = State.packs.findIndex(p => p.slug === 'classic');
            let targetBaseIdx = classicIdx >= 0 ? classicIdx : 0;

            const matchedTileIdx = tilesSlug ? State.packs.findIndex(p => p.slug === tilesSlug) : -1;
            if (matchedTileIdx >= 0) {
                targetBaseIdx = matchedTileIdx;
            } else if (tilesUrl) {
                const customImg = await ImageLoader.loadExternalCORS(tilesUrl);
                if (!customImg) {
                    alert('Could not load the tiles URL from your profile "Import Custom" tab. Make sure it is a direct image link, such as i.imgur.com/example.png');
                    return;
                }
                targetBaseIdx = upsertCustomTilesPack({ name: 'Custom Tiles', url: tilesUrl, img: customImg });
            }

            State.presetBaseline = null;
            State.basePackIndex = targetBaseIdx;
            try { localStorage.removeItem(Config.RESET_PREFS_KEY); } catch (_) {}
            await ImageLoader.loadPackImage(State.basePack);

            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) State.cellAssignments[`${x},${y}`] = State.basePackIndex;
            }

            const slugToIdx = new Map(State.packs.map((p, idx) => [p.slug, idx]));
            await Promise.all(Config.ALL_EXTRA_ITEMS.map(async item => {
                const val = labelToUrl[item.formLabel] || '';
                if (!val) { State.extraAssignments[item.file] = null; return; }
                const slug = parsePackSlug(val);
                if (slug && slugToIdx.has(slug)) {
                    const pIdx = slugToIdx.get(slug);
                    const img = await ImageLoader.loadExtraImage(State.packs[pIdx], item.file);
                    State.extraAssignments[item.file] = img ? pIdx : null;
                } else {
                    const extImg = await ImageLoader.loadExternalCORS(val);
                    State.extraAssignments[item.file] = extImg ? val : null;
                }
            }));

            State.customBaselineExtras = { ...State.extraAssignments };
            if (tilesUrl && !State.isLocalDataUrl(tilesUrl) && State.basePack?.slug === Config.CUSTOM_SLUG && State.basePack.img) {
                const tempC = document.createElement('canvas');
                tempC.width = Config.COLS * Config.TILE_SIZE;
                tempC.height = Config.ROWS * Config.TILE_SIZE;
                tempC.getContext('2d').drawImage(State.basePack.img, 0, 0, tempC.width, tempC.height);
                const hash = await Storage.computeCanvasHash(tempC);
                Storage.saveCachedUrlForHash(hash, tilesUrl);
            }
            await onSynced();
        }

        async function detectActiveProfilePresetName() {
            const texDoc = await ImageLoader.getTexturesDoc();
            const appRoot = texDoc.querySelector('#root, main') || texDoc.body;
            const availTab = Array.from(appRoot.querySelectorAll('a, button, div, span, li'))
            .filter(node => !node.closest('#tp-mixer-backdrop, #tp-rpg-launcher-cluster') && node.textContent.trim() === 'Available Packs')
            .pop();
            const wasOnAvailable = texDoc !== document || Boolean(appRoot.querySelector('img[src*="/tiles.png"]'));

            const { labelToInput } = await openAndMapCustomInputs();
            const tilesUrl = (labelToInput.Tiles?.value || '').trim();

            if (wasOnAvailable && availTab) {
                availTab.click();
                await new Promise(r => setTimeout(r, 80));
            }
            if (!tilesUrl) return null;

            const presets = Storage.getPresets();
            const byUrl = presets.find(p => p.customTilesUrl && p.customTilesUrl === tilesUrl);
            if (byUrl) return byUrl.name;

            const slugMatch = tilesUrl.match(/\/textures\/([^/]+)\//i)?.[1]?.toLowerCase();
            if (slugMatch) {
                const pack = State.packs.find(p => p.slug === slugMatch);
                if (pack) return pack.name;
            }

            const img = await ImageLoader.loadExternalCORS(tilesUrl);
            if (img) {
                const c = document.createElement('canvas');
                c.width = Config.COLS * Config.TILE_SIZE;
                c.height = Config.ROWS * Config.TILE_SIZE;
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                const hash = await Storage.computeCanvasHash(c);
                const cachedUrl = hash ? Storage.getCachedUrlForHash(hash) : null;
                if (cachedUrl) {
                    const byCached = presets.find(p => p.customTilesUrl === cachedUrl);
                    if (byCached) return byCached.name;
                }
            }
            return null;
        }

        async function submitFieldValues(fieldValues) {
            const savedScrollX = window.scrollX;
            const savedScrollY = window.scrollY;
            const restoreScroll = () => {
                if (window.scrollX !== savedScrollX || window.scrollY !== savedScrollY) {
                    window.scrollTo(savedScrollX, savedScrollY);
                }
            };

            let mapped = await openAndMapCustomInputs();
            for (let attempt = 0; attempt < 5 && !mapped.labelToInput.Tiles; attempt++) {
                await new Promise(r => setTimeout(r, 100));
                mapped = await openAndMapCustomInputs();
            }
            const { appRoot, labelToInput } = mapped;
            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;

            for (const [label, val] of Object.entries(fieldValues)) {
                const inp = labelToInput[label];
                if (!inp) continue;
                inp.focus({ preventScroll: true });
                nativeSetter.call(inp, val);
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            }
            restoreScroll();

            await new Promise(r => setTimeout(r, 150));

            const submitBtn = Array.from(appRoot.querySelectorAll('button, input[type="submit"], a'))
            .find(el => !el.closest('#tp-mixer-backdrop') && el.textContent.trim().toUpperCase() === 'IMPORT TEXTURES');
            if (submitBtn && !submitBtn.disabled) {
                const onScrollLock = () => restoreScroll();
                window.addEventListener('scroll', onScrollLock, { passive: true });
                submitBtn.click();
                restoreScroll();
                setTimeout(() => {
                    restoreScroll();
                    window.removeEventListener('scroll', onScrollLock);
                }, 400);
            }
        }

        return { importFromProfile, submitFieldValues, detectActiveProfilePresetName };
    })();

    // =========================================================================
    // 13. MAIN MIXER MODAL & BOOTSTRAP
    // =========================================================================
    async function openMixerModal(initialShare = null) {
        if (document.getElementById('tp-mixer-backdrop')) return;
        UIHelpers.injectStyles();

        const texDoc = await ImageLoader.getTexturesDoc();
        State.packs = ImageLoader.discoverPacksFromPage(texDoc);
        if (!State.packs.length) {
            alert('No texture packs detected yet—wait a moment for the page to finish loading.');
            return;
        }

        await Storage.loadSavedStateOrDefault();
        const initialPackIndices = new Set([State.basePackIndex]);
        Object.values(State.cellAssignments).forEach(v => {
            if (typeof v === 'number' && State.packs[v]) initialPackIndices.add(v);
        });
        await Promise.all(Array.from(initialPackIndices).map(idx => ImageLoader.loadPackImage(State.packs[idx])));

        const { el, setSafeBgUrl } = UIHelpers;
        const backdrop = el('div', { id: 'tp-mixer-backdrop' }, {
            position: 'fixed', inset: '0', backgroundColor: 'rgba(0, 0, 0, 0.82)', zIndex: '10000',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif', color: '#e5e5e5'
        });

        const modal = el('div', { className: 'tp-metal-grain' }, {
            position: 'relative',
            backgroundColor: '#363a45',
            backgroundImage: 'linear-gradient(165deg, #434854 0%, #353944 48%, #2b2e38 100%)',
            borderTop: '1px solid #7f8699',
            borderLeft: '1px solid #6e7587',
            borderRight: '1px solid #1a1c22',
            borderBottom: '1px solid #14161b',
            borderRadius: '8px',
            padding: '10px 12px 9px 12px',
            width: 'fit-content',
            maxWidth: '100%',
            maxHeight: '100%',
            boxSizing: 'border-box',
            overflowY: 'visible',
            boxShadow: [
                'inset 0 1px 0 rgba(255, 255, 255, 0.22)',
                'inset 1px 0 0 rgba(255, 255, 255, 0.14)',
                'inset 0 -2px 3px rgba(0, 0, 0, 0.55)',
                'inset -2px 0 3px rgba(0, 0, 0, 0.45)'
            ].join(', '),
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
        });

        const modalBevelShell = el('div', { className: 'tp-metal-grain' }, {
            position: 'relative',
            padding: '16px',
            borderRadius: '18px',
            background: 'linear-gradient(145deg, #747b8f 0%, #484d5c 36%, #23262f 70%, #15171e 100%)',
            borderTop: '1.5px solid #a8b0c7',
            borderLeft: '1.5px solid #9098b0',
            borderRight: '1.5px solid #101217',
            borderBottom: '1.5px solid #0b0c10',
            boxShadow: [
                '0 26px 60px rgba(0, 0, 0, 0.92)',
                '0 6px 18px rgba(0, 0, 0, 0.7)',
                'inset 0 1px 1px rgba(255, 255, 255, 0.38)',
                'inset -2px -2px 4px rgba(0, 0, 0, 0.85)'
            ].join(', '),
            width: 'fit-content',
            maxWidth: '97vw',
            maxHeight: '96vh',
            boxSizing: 'border-box',
            display: 'flex'
        }, [modal]);

        const version = (typeof GM_info !== 'undefined' && GM_info.script?.version) ? GM_info.script.version : Config.VERSION;
        const makeRivet = () => el('span', {}, {
            width: '4px', height: '4px', borderRadius: '50%',
            backgroundColor: '#252830', border: '1px solid #14161b',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 1px 0 rgba(255, 255, 255, 0.12)',
            flexShrink: '0'
        });
        const title = el('div', {}, {
            display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '5px',
            lineHeight: '1.1', flexShrink: '0',
            backgroundColor: '#262932',
            backgroundImage: 'linear-gradient(160deg, #363b48 0%, #232630 55%, #1a1d24 100%)',
            borderTop: '1px solid #70788c',
            borderLeft: '1px solid #5e6678',
            borderRight: '1px solid #16181f',
            borderBottom: '1px solid #12141a',
            borderRadius: '6px',
            padding: '4px 6px',
            boxShadow: '1px 2px 4px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.18)'
        }, [
            el('div', {}, { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignSelf: 'stretch' }, [makeRivet(), makeRivet()]),
            el('div', {}, { display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '4px' }, [
                el('strong', { text: 'TEXTURE WORKSHOP' }, {
                    fontFamily: "'Arial Narrow', 'Bahnschrift', 'Helvetica Neue', sans-serif",
                    fontSize: '12.5px',
                    fontWeight: '800',
                    letterSpacing: '0.4px',
                    color: '#dfe4f0',
                    whiteSpace: 'nowrap',
                    textShadow: '0 -1px 1px rgba(0, 0, 0, 0.96), 0 1px 0 rgba(255, 255, 255, 0.22)'
                }),
                el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }, [
                    el('span', { text: `V${version}` }, {
                        display: 'inline-block',
                        fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                        fontSize: '9px',
                        fontWeight: '800',
                        letterSpacing: '1.1px',
                        color: '#f2f5fc',
                        backgroundColor: '#12151c',
                        borderTop: '1px solid #485063',
                        borderLeft: '1px solid #3c4354',
                        borderRight: '1px solid #090a0d',
                        borderBottom: '1px solid #090a0d',
                        borderRadius: '2px',
                        padding: '1.5px 5px',
                        lineHeight: '1.05',
                        transform: 'rotate(-3.4deg) translateY(0.5px)',
                        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                        textShadow: '0 1px 1px rgba(0, 0, 0, 0.95)'
                    }),
                    el('span', { text: 'by Logicus' }, {
                        fontSize: '10px',
                        fontWeight: '600',
                        color: '#74c7c2',
                        whiteSpace: 'nowrap',
                        textShadow: '0 1px 1px rgba(0, 0, 0, 0.85)'
                    })
                ])
            ]),
            el('div', {}, { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignSelf: 'stretch' }, [makeRivet(), makeRivet()])
        ]);

        const baseBtnText = el('span', {}, { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
        const baseBtn = el('button', { type: 'button' }, {
            backgroundColor: '#2a2a2a', color: '#fff', border: '1px solid #555', borderRadius: '4px 0 0 4px',
            height: '24px', boxSizing: 'border-box', padding: '0 7px', fontSize: '12px', lineHeight: '1', width: '132px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '5px', textAlign: 'left'
        }, [baseBtnText, el('span', { text: '▾' }, { fontSize: '10px', color: '#bbb', flexShrink: '0' })]);

        const baseSearchInput = el('input', {
            type: 'text',
            className: 'tp-input',
            placeholder: 'Filter base packs...'
        }, {
            width: '100%', padding: '5px 8px', fontSize: '12px'
        });

        const baseSearchWrap = el('div', {}, {
            position: 'sticky', top: '0', backgroundColor: '#222',
            padding: '6px 8px', borderBottom: '1px solid #444', zIndex: '2'
        }, [baseSearchInput]);

        const baseItemsContainer = el('div', {}, {
            display: 'flex', flexDirection: 'column', padding: '4px 0'
        });

        const baseMenu = el('div', {}, {
            position: 'absolute', top: 'calc(100% + 4px)', left: '0', minWidth: '235px', maxHeight: '300px',
            overflowY: 'auto', backgroundColor: '#222', border: '1px solid #666', borderRadius: '5px',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.8)', zIndex: '10003', display: 'none', flexDirection: 'column'
        }, [baseSearchWrap, baseItemsContainer]);

        let isBaseMenuOpen = false;
        const setBaseMenuOpen = open => {
            isBaseMenuOpen = open;
            baseMenu.style.display = open ? 'flex' : 'none';
            baseBtn.style.borderColor = open ? '#888' : '#555';
            topBar.style.zIndex = open ? '10004' : '5';
            StampMode.redrawConduit();
            if (open) {
                baseSearchInput.value = '';
                filterBaseMenu('');
                baseMenu.querySelector('[data-current="true"]')?.scrollIntoView({ block: 'nearest' });
                requestAnimationFrame(() => baseSearchInput.focus());
            }
        };

        baseSearchInput.addEventListener('click', e => e.stopPropagation());
        baseSearchInput.addEventListener('input', () => filterBaseMenu(baseSearchInput.value));
        baseSearchInput.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setBaseMenuOpen(false);
                baseBtn.focus();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                const firstMatch = baseItemsContainer.querySelector('[data-pack-opt="true"]:not([style*="display: none"])');
                if (firstMatch) firstMatch.click();
            }
        });

        let syncQueue = Promise.resolve();
        function syncAllUI(pushHistory = false) {
            syncQueue = syncQueue.then(async () => {
                State.pruneRecolorMeta();
                if (pushHistory) {
                    if (!RecolorBar.isEditing) State.recolorDrafts = {};
                    if (workshopNotice.dataset.isShareBanner === 'true') {
                        delete workshopNotice.dataset.isShareBanner;
                        workshopNotice.style.display = 'none';
                        if (workshopNoticeTimer) {
                            clearTimeout(workshopNoticeTimer);
                            workshopNoticeTimer = null;
                        }
                    }
                    HistoryManager.push();
                }
                Storage.saveState();
                ledMod.dot.classList.toggle('is-amber', State.isAnythingModified());
                pulseSyncLed();
                syncUndoRedoButtons();
                syncResetButtonState();
                syncBaseDropdownOptions();
                refreshBottomBars();
                CanvasEngine.rebuildComposite();
                redrawMainCanvas();
                if (isInspectMode || RecolorBar.isEditing) {
                    if (State.hoveredCell) {
                        updateTooltipContent();
                        positionTooltip();
                    } else if (State.hoveredAnimInfo && isInspectMode) {
                        await updateAnimTooltipContent();
                        positionTooltip();
                    } else if (RecolorBar.isEditing) {
                        refreshPinnedRecolorInspect();
                    }
                }
                syncSpecimenWellBackdrops();
                if (isPreviewOpen) {
                    await MapPreview.refreshExtras();
                    MapPreview.render();
                } else {
                    MapPreview.invalidate();
                }
                syncUploadStatusPill();
            }).catch(() => {});
            return syncQueue;
        }

        function upsertCustomTilesPack({ name, url, img }) {
            let customIdx = State.packs.findIndex(p => p.slug === Config.CUSTOM_SLUG);
            const customPack = { name, slug: Config.CUSTOM_SLUG, url, img, extras: {} };

            if (customIdx >= 0) {
                State.packs[customIdx] = customPack;
            } else {
                State.packs.unshift(customPack);
                customIdx = 0;
                for (const k of Object.keys(State.cellAssignments)) {
                    if (typeof State.cellAssignments[k] === 'number') State.cellAssignments[k] += 1;
                }
                for (const k of Object.keys(State.extraAssignments)) {
                    if (typeof State.extraAssignments[k] === 'number') State.extraAssignments[k] += 1;
                }
                if (State.presetBaseline) {
                    for (const k of Object.keys(State.presetBaseline.cells || {})) {
                        if (typeof State.presetBaseline.cells[k] === 'number') State.presetBaseline.cells[k] += 1;
                    }
                    for (const k of Object.keys(State.presetBaseline.extras || {})) {
                        if (typeof State.presetBaseline.extras[k] === 'number') State.presetBaseline.extras[k] += 1;
                    }
                    for (const entry of Object.values(State.presetBaseline.recolorMeta || {})) {
                        if (entry && typeof entry.source === 'number') entry.source += 1;
                    }
                }
                for (const entry of Object.values(State.recolorMeta)) {
                    if (entry && typeof entry.source === 'number') entry.source += 1;
                }
            }
            return customIdx;
        }

        const importFromCustomTab = () => {
            if (RecolorBar.isToolMode) RecolorBar.close();
            setBaseMenuOpen(false);
            return ProfileSync.importFromProfile({
                upsertCustomTilesPack,
                onSynced: () => syncAllUI(true)
            });
        };

        async function selectBasePack(nextIdx) {
            if (RecolorBar.isToolMode) RecolorBar.close();
            setBaseMenuOpen(false);
            if (nextIdx === State.basePackIndex && !State.presetBaseline) return;
            const hadEdits = State.isAnythingModified();
            State.presetBaseline = null;
            State.basePackIndex = nextIdx;
            try { localStorage.removeItem(Config.RESET_PREFS_KEY); } catch (_) {}
            await ImageLoader.loadPackImage(State.basePack);
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) State.cellAssignments[`${x},${y}`] = State.basePackIndex;
            }
            await Storage.assignBaseExtras(State.basePackIndex);

            const customIdx = State.packs.findIndex(p => p.slug === Config.CUSTOM_SLUG);
            if (customIdx >= 0 && State.basePackIndex !== customIdx) {
                const stillReferenced = Object.values(State.cellAssignments).includes(customIdx)
                || Object.values(State.extraAssignments).includes(customIdx)
                || Object.values(State.recolorMeta).some(m => m && m.source === customIdx);
                if (!stillReferenced) {
                    State.packs.splice(customIdx, 1);
                    if (State.basePackIndex > customIdx) State.basePackIndex -= 1;
                    for (const k of Object.keys(State.cellAssignments)) {
                        if (typeof State.cellAssignments[k] === 'number' && State.cellAssignments[k] > customIdx) {
                            State.cellAssignments[k] -= 1;
                        }
                    }
                    for (const k of Object.keys(State.extraAssignments)) {
                        if (typeof State.extraAssignments[k] === 'number' && State.extraAssignments[k] > customIdx) {
                            State.extraAssignments[k] -= 1;
                        }
                    }
                    for (const entry of Object.values(State.recolorMeta)) {
                        if (entry && typeof entry.source === 'number' && entry.source > customIdx) {
                            entry.source -= 1;
                        }
                    }
                }
            }

            await syncAllUI(true);
            if (hadEdits) {
                showWorkshopNotice(`Replaced previous mix with "${State.basePack.name}" — press ↶ or Ctrl+Z anytime to undo.`, null, 4500);
            }
        }

        async function applyCustomTilesAsset({ url, img, label }) {
            if (RecolorBar.isToolMode) RecolorBar.close();
            const packName = label ? `Custom (${label})` : 'Custom Tiles';
            const customIdx = upsertCustomTilesPack({ name: packName, url, img });
            State.presetBaseline = null;
            State.basePackIndex = customIdx;

            try { localStorage.removeItem(Config.RESET_PREFS_KEY); } catch (_) {}
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) State.cellAssignments[`${x},${y}`] = customIdx;
            }
            State.customBaselineExtras = { ...State.extraAssignments };
            if (url && !State.isLocalDataUrl(url)) {
                CanvasEngine.rebuildComposite();
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                Storage.saveCachedUrlForHash(hash, url);
            }
            syncAllUI(true);
        }

        function filterBaseMenu(rawQuery) {
            const q = (rawQuery || '').trim().toLowerCase();
            baseItemsContainer.querySelectorAll('[data-action-opt="true"]').forEach(node => {
                node.style.display = q ? 'none' : 'block';
            });
            let visibleCount = 0;
            baseItemsContainer.querySelectorAll('[data-pack-opt="true"]').forEach(node => {
                const match = node.dataset.nameLower.includes(q);
                node.style.display = match ? 'block' : 'none';
                if (match) visibleCount++;
            });
            const emptyNote = baseItemsContainer.querySelector('[data-empty-note="true"]');
            if (emptyNote) emptyNote.style.display = visibleCount === 0 ? 'block' : 'none';
            if (typeof StampMode !== 'undefined') StampMode.redrawConduit();
        }

        function syncBaseDropdownOptions() {
            baseBtnText.textContent = State.activeBaselineName;
            baseItemsContainer.innerHTML = '';

            const importOpt = el('div', { text: '[Load from Profile]', 'data-action-opt': 'true' }, {
                padding: '6px 10px', fontSize: '12px', fontWeight: '600', color: '#8ecae6',
                cursor: 'pointer', userSelect: 'none'
            });
            importOpt.addEventListener('mouseenter', () => { importOpt.style.backgroundColor = '#2c3540'; });
            importOpt.addEventListener('mouseleave', () => { importOpt.style.backgroundColor = 'transparent'; });
            importOpt.addEventListener('click', e => { e.stopPropagation(); importFromCustomTab(); });
            baseItemsContainer.appendChild(importOpt);

            const customAssetOpt = el('div', { text: '[Load Custom tiles.png (URL or File)...]', 'data-action-opt': 'true' }, {
                padding: '6px 10px', fontSize: '12px', fontWeight: '600', color: '#8ce68c',
                borderBottom: '1px solid #444', marginBottom: '4px', cursor: 'pointer', userSelect: 'none'
            });
            customAssetOpt.addEventListener('mouseenter', () => { customAssetOpt.style.backgroundColor = '#253525'; });
            customAssetOpt.addEventListener('mouseleave', () => { customAssetOpt.style.backgroundColor = 'transparent'; });
            customAssetOpt.addEventListener('click', async e => {
                e.stopPropagation();
                setBaseMenuOpen(false);
                const res = await Dialogs.openCustomAssetImportDialog({
                    title: 'Load Custom tiles.png',
                    expectedFiles: ['tiles.png']
                });
                if (res) await applyCustomTilesAsset(res);
            });
            baseItemsContainer.appendChild(customAssetOpt);

            State.packs.forEach((p, idx) => {
                const isCurrent = idx === State.basePackIndex && !State.presetBaseline;
                const opt = el('div', {
                    text: isCurrent ? `${p.name} (Current)` : p.name,
                    'data-current': String(isCurrent),
                    'data-pack-opt': 'true',
                    'data-name-lower': p.name.toLowerCase()
                }, {
                    padding: '6px 10px', fontSize: '12px', color: isCurrent ? '#777' : '#eee',
                    backgroundColor: isCurrent ? '#1b1b1b' : 'transparent', cursor: isCurrent ? 'default' : 'pointer', userSelect: 'none'
                });
                if (!isCurrent) {
                    opt.addEventListener('mouseenter', () => { opt.style.backgroundColor = '#333'; });
                    opt.addEventListener('mouseleave', () => { opt.style.backgroundColor = 'transparent'; });
                    opt.addEventListener('click', e => { e.stopPropagation(); selectBasePack(idx); });
                }
                baseItemsContainer.appendChild(opt);
            });

            baseItemsContainer.appendChild(el('div', {
                text: 'No matching packs',
                'data-empty-note': 'true'
            }, {
                display: 'none', padding: '8px 10px', fontSize: '11px', color: '#777', fontStyle: 'italic', textAlign: 'center'
            }));
        }

        let endGripSwipe = null;
        let lastPreviewPointer = null;
        baseBtn.addEventListener('click', e => { e.stopPropagation(); setBaseMenuOpen(!isBaseMenuOpen); });
        const onDocClickCloseBase = e => { if (isBaseMenuOpen && !baseDropdownWrap.contains(e.target)) setBaseMenuOpen(false); };
        const onWinBlurCloseBase = () => {
            if (isBaseMenuOpen) setBaseMenuOpen(false);
            if (typeof endGripSwipe === 'function') endGripSwipe();
            if (State.previewHoveredTarget) {
                State.previewHoveredTarget = null;
                MapPreview.setHoveredTile(null);
                redrawMainCanvas();
                refreshAnimHighlights();
            }
            if (State.isAltHeld || State.isShiftHeld) {
                State.isAltHeld = false;
                State.isShiftHeld = false;
                syncApplyExportButtonLabel();
                RecolorBar.syncCursors();
            }
        };
        document.addEventListener('click', onDocClickCloseBase);
        window.addEventListener('blur', onWinBlurCloseBase);

        const baseDropdownWrap = el('div', {}, { position: 'relative', display: 'inline-block' }, [baseBtn, baseMenu]);
        const browseBaseBtn = el('button', {
            type: 'button',
            className: 'tp-btn',
            text: '▦',
            title: 'Browse Base packs visually'
        }, {
            height: '24px',
            boxSizing: 'border-box',
            padding: '0 8px',
            fontSize: '12px',
            lineHeight: '1',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffd700',
            borderColor: '#555',
            borderRadius: '0 4px 4px 0',
            marginLeft: '-1px'
        });
        browseBaseBtn.addEventListener('click', e => {
            e.stopPropagation();
            setBaseMenuOpen(false);
            Dialogs.openBasePackPickerSubwindow(selectBasePack, { initialStampMode: false, onEnterStampMode: StampMode.enter });
        });

        const baseWrapper = el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px' }, [
            el('span', { text: 'Base:' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
            el('div', {}, { display: 'inline-flex', alignItems: 'stretch' }, [baseDropdownWrap, browseBaseBtn])
        ]);
        syncBaseDropdownOptions();

        const resetBtn = el('button', {
            className: 'tp-btn tp-btn-danger',
            text: 'Reset...',
            title: 'Choose which categories to revert back to the current Base pack'
        });
        const undoBtn = el('button', { className: 'tp-btn', text: '↶', title: 'Undo (Ctrl+Z)' }, { padding: '5px 9px', fontSize: '13px', fontWeight: '700', lineHeight: '1' });
        const redoBtn = el('button', { className: 'tp-btn', text: '↷', title: 'Redo (Ctrl+Y / Ctrl+Shift+Z)' }, { padding: '5px 9px', fontSize: '13px', fontWeight: '700', lineHeight: '1' });
        const presetsBtn = el('button', { className: 'tp-btn', text: 'Presets...', title: 'Save/Import your favorite packs' }, {
            height: '24px', boxSizing: 'border-box', padding: '0 9px', lineHeight: '1', display: 'inline-flex', alignItems: 'center'
        });
        const applyExportBtn = el('button', {
            className: 'tp-btn tp-btn-green',
            text: 'Apply →',
            title: 'Apply pack to TagPro Profile or download files • Shift + Click to instantly download .zip'
        }, {
            minWidth: '78px',
            textAlign: 'center',
            padding: '5px 11px',
            fontWeight: '700',
            border: '1px solid #74cf78',
            boxShadow: '0 0 10px rgba(46, 125, 50, 0.4), inset 2px 3px 5px rgba(0, 34, 4, 0.68), inset -1px -1px 0 rgba(165, 248, 170, 0.3)',
            whiteSpace: 'nowrap'
        });

        const makeLedUnit = (label, title) => {
            const dot = el('span', { className: 'tp-led-dot' });
            const row = el('div', { className: 'tp-led-row', title }, {}, [
                dot,
                el('span', { className: 'tp-led-label', text: label })
            ]);
            return { dot, row };
        };

        const ledPwr = makeLedUnit('PWR', 'PWR: Workshop active');
        ledPwr.dot.classList.add('is-red');
        const ledMod = makeLedUnit('MOD', 'MOD: Lit amber when mix differs from Base pack');
        const ledHost = makeLedUnit('HOST', 'HOST: Green when all assets have URLs, amber when upload needed');
        const ledSync = makeLedUnit('SYNC', 'SYNC: Flashes cyan when state saves or syncs');
        const ledBank = el('div', { className: 'tp-led-housing' }, {}, [ledPwr.row, ledMod.row, ledHost.row, ledSync.row]);

        let syncLedTimer = null;
        const pulseSyncLed = () => {
            ledSync.dot.classList.add('is-cyan');
            if (syncLedTimer) clearTimeout(syncLedTimer);
            syncLedTimer = setTimeout(() => ledSync.dot.classList.remove('is-cyan'), 360);
        };

        const uploadStatusPill = el('span', { className: 'tp-status-pill tp-status-ready' });
        let matchedTilesUrl = null;
        let hashCheckSeq = 0;

        CanvasEngine.setOnCustomImgLoaded(() => {
            redrawMainCanvas();
            syncUploadStatusPill();
        });
        CanvasEngine.setOnCompositeRebuilt(() => {
            MapPreview.invalidate();
            if (isPreviewOpen && !MapPreview.isAnimating) MapPreview.render();
        });

        async function syncUploadStatusPill() {
            const seq = ++hashCheckSeq;
            const tilesIsLocal = State.basePack?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(State.basePack.url);
            const hasCustomOrMixedCells = Object.values(State.cellAssignments).some(v => v !== State.basePackIndex || State.isCellCustom(v));
            const tilesNeedCheck = State.isTilesModified() || tilesIsLocal || hasCustomOrMixedCells;
            const localExtras = State.getModifiedLocalExtras();

            matchedTilesUrl = null;
            const unhostedFiles = [];

            if (tilesNeedCheck) {
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                if (seq !== hashCheckSeq) return;
                matchedTilesUrl = Storage.getCachedUrlForHash(hash);
                if (!matchedTilesUrl && State.presetBaseline?.name) {
                    const rs = Dialogs.getResetCategoryStatus();
                    if (!rs.walls && !rs.elements) {
                        const matchedPreset = Storage.getPresets().find(p => !p.sampleId && p.name === State.presetBaseline.name && p.customTilesUrl && !State.isLocalDataUrl(p.customTilesUrl));
                        if (matchedPreset) {
                            matchedTilesUrl = matchedPreset.customTilesUrl;
                            if (hash) Storage.saveCachedUrlForHash(hash, matchedTilesUrl);
                        }
                    }
                }
                if (matchedTilesUrl) {
                    await Storage.upgradeMatchingPresetWithUrl(matchedTilesUrl);
                } else {
                    unhostedFiles.push('tiles.png');
                }
            }

            for (const item of localExtras) {
                const img = await ImageLoader.loadExternalCORS(State.extraAssignments[item.file]);
                if (seq !== hashCheckSeq) return;
                if (!img) {
                    unhostedFiles.push(item.file);
                    continue;
                }
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || img.width;
                c.height = img.naturalHeight || img.height;
                c.getContext('2d').drawImage(img, 0, 0);
                const hash = await Storage.computeCanvasHash(c);
                if (seq !== hashCheckSeq) return;
                if (!Storage.getCachedUrlForHash(hash)) {
                    unhostedFiles.push(item.file);
                }
            }

            if (unhostedFiles.length > 0) {
                const canAuto = typeof GM_xmlhttpRequest === 'function';
                ledHost.dot.classList.remove('is-green');
                ledHost.dot.classList.add('is-amber');
                uploadStatusPill.className = 'tp-status-pill tp-status-upload';
                uploadStatusPill.textContent = unhostedFiles.length === 1
                    ? `⚠ ${unhostedFiles[0]}\nneeds upload`
                    : `⚠ ${unhostedFiles.length} files\nneed upload`;
                uploadStatusPill.title = canAuto
                    ? `Ready for 1-click auto-upload via Catbox.moe: ${unhostedFiles.join(', ')}`
                    : `Needs hosted URL in Apply / Export...: ${unhostedFiles.join(', ')}`;
                applyExportBtn.dataset.defaultLabel = canAuto ? '☁ Apply' : 'Apply / Export...';
                applyExportBtn.title = canAuto
                    ? 'Auto-upload modified files & apply to TagPro Profile in 1 click • Right-Click (or Shift/Alt+Click) for Export / Manual URLs'
                : 'Open Apply & Export screen to host modified files • Right-Click (or Shift/Alt+Click) anytime';
                syncApplyExportButtonLabel();
                return;
            }

            ledHost.dot.classList.remove('is-amber');
            ledHost.dot.classList.add('is-green');
            uploadStatusPill.className = 'tp-status-pill tp-status-ready';
            uploadStatusPill.textContent = '✓ All assets\nready to apply';
            uploadStatusPill.title = matchedTilesUrl
                ? `Hosted URL linked (${matchedTilesUrl}) — Click to apply in 1 click.`
                : 'All active files already have direct URLs — Click to apply in 1 click.';
            applyExportBtn.dataset.defaultLabel = 'Apply →';
            applyExportBtn.title = 'Apply directly to TagPro Profile in 1 click • Right-Click (or Shift/Alt+Click) to Export / Download files';
            syncApplyExportButtonLabel();
        }

        let isPoweringOff = false;
        let isGuardOpen = false;
        let guardAutoCloseTimer = null;

        const triggerPowerOff = () => {
            if (isPoweringOff) return;
            isPoweringOff = true;
            if (guardAutoCloseTimer) clearTimeout(guardAutoCloseTimer);

            if (!isGuardOpen) {
                isGuardOpen = true;
                safetyCover.style.transition = 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1)';
                safetyCover.style.transform = 'perspective(110px) rotateX(76deg)';
            }

            rockerInner.style.transition = 'transform 0.08s ease, background 0.08s ease, box-shadow 0.08s ease';
            rockerInner.style.transform = 'perspective(90px) rotateX(-16deg) translateY(2px)';
            rockerInner.style.backgroundImage = 'linear-gradient(180deg, #691414 0%, #992222 46%, #d94848 100%)';
            rockerInner.style.boxShadow = 'inset 0 -3px 5px rgba(255, 175, 175, 0.3), inset 0 5px 8px rgba(0, 0, 0, 0.88)';

            ledPwr.dot.classList.remove('is-red');
            ledMod.dot.classList.remove('is-amber');
            ledHost.dot.classList.remove('is-green', 'is-amber');
            ledSync.dot.classList.remove('is-cyan');
            modeLightFill.style.transition = 'none';
            modeLightFill.style.opacity = '0';
            recolorTapFill.style.transition = 'none';
            recolorTapFill.style.opacity = '0';
            modeLightStrip.style.backgroundColor = '#111318';
            modeLightStrip.style.boxShadow = 'inset 0 1px 2px rgba(0, 0, 0, 0.95)';
            recolorStripTap.style.backgroundColor = '#111318';
            recolorStripTap.style.boxShadow = 'inset 0 1px 2px rgba(0, 0, 0, 0.95)';
            StampMode.redrawConduit();

            MapPreview.setAnimating(false);
            document.querySelectorAll('.tp-mixer-anim-active').forEach(node => {
                node.style.animationPlayState = 'paused';
            });

            uploadStatusPill.textContent = '⚠ PWR LOSS\nSHUTTING DOWN';
            uploadStatusPill.classList.add('tp-lcd-poweroff');
            footerLegend.classList.add('tp-lcd-poweroff');

            const hadSideDrawerOpen = isPreviewOpen || StampMode.isActive;
            if (StampMode.isActive) {
                StampMode.exit();
            }
            if (isPreviewOpen) {
                rightPreviewPane.style.transition = 'max-width 0.22s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.12s ease 0.10s';
                rightPreviewPane.style.maxWidth = '0px';
                rightPreviewPane.style.opacity = '0';
                rightPreviewPane.style.pointerEvents = 'none';
                gripChevron.textContent = '▸';
            }

            const collapseDelay = hadSideDrawerOpen ? 220 : 130;
            if (hadSideDrawerOpen) {
                StampMode.syncLayout(isInspectMode);
            }
            setTimeout(() => {
                const asmR = workshopAssembly.getBoundingClientRect();
                const wireEl = document.getElementById('tp-stamp-wire-svg');
                if (wireEl && asmR.width && asmR.height) {
                    const cx = Math.round(asmR.left + asmR.width * 0.5);
                    const cy = Math.round(asmR.top + asmR.height * 0.5);
                    wireEl.style.transformOrigin = `${cx}px ${cy}px`;
                }
                workshopAssembly.classList.add('tp-crt-poweroff');
                wireEl?.classList.add('tp-crt-poweroff');
            }, collapseDelay);

            setTimeout(() => cleanupModal(), collapseDelay + 430);
        };

        const rockerInner = el('div', {}, {
            width: '100%',
            height: '100%',
            borderRadius: '3px',
            backgroundColor: '#a32424',
            backgroundImage: 'linear-gradient(180deg, #de4c4c 0%, #9e2222 52%, #631212 100%)',
            borderTop: '1px solid #f28585',
            borderLeft: '1px solid #cf5757',
            borderRight: '1px solid #450b0b',
            borderBottom: '1px solid #300606',
            boxShadow: 'inset 0 3px 4px rgba(255, 185, 185, 0.28), inset 0 -5px 8px rgba(0, 0, 0, 0.8), 0 2px 3px rgba(0, 0, 0, 0.75)',
            transformOrigin: 'center center',
            transform: 'perspective(90px) rotateX(14deg) translateY(-1.5px)',
            transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), background 0.14s ease, box-shadow 0.14s ease',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '4px 0',
            boxSizing: 'border-box',
            pointerEvents: 'none'
        }, [
            el('span', {}, {
                width: '2px', height: '7px', borderRadius: '1px',
                backgroundColor: '#ffdede',
                boxShadow: '0 0 4px rgba(255, 180, 180, 0.85), 0 1px 1px rgba(0, 0, 0, 0.8)'
            }),
            el('div', {}, {
                width: '14px', height: '1px',
                backgroundColor: 'rgba(0, 0, 0, 0.45)',
                boxShadow: '0 1px 0 rgba(255, 255, 255, 0.14)'
            }),
            el('span', {}, {
                width: '7px', height: '7px', borderRadius: '50%',
                border: '1.6px solid rgba(255, 215, 215, 0.72)',
                boxSizing: 'border-box'
            })
        ]);

        const safetyCover = el('div', {}, {
            position: 'absolute',
            inset: '1px',
            borderRadius: '4px',
            backgroundColor: 'rgba(185, 32, 32, 0.46)',
            backgroundImage: 'linear-gradient(155deg, rgba(255, 150, 150, 0.32) 0%, rgba(185, 28, 28, 0.42) 55%, rgba(95, 10, 10, 0.62) 100%)',
            borderTop: '2px solid #4a4f5e',
            borderLeft: '1px solid rgba(255, 165, 165, 0.55)',
            borderRight: '1px solid rgba(90, 12, 12, 0.85)',
            borderBottom: '1px solid rgba(70, 8, 8, 0.9)',
            boxShadow: '0 2px 5px rgba(0, 0, 0, 0.8), inset 0 1px 1px rgba(255, 255, 255, 0.35)',
            transformOrigin: 'top center',
            transform: 'perspective(110px) rotateX(0deg)',
            transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.15s ease',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            overflow: 'hidden',
            pointerEvents: 'none',
            zIndex: '3'
        }, [
            el('div', {}, {
                height: '5px',
                background: 'linear-gradient(90deg, #2a2d36 0%, #7a8194 50%, #2a2d36 100%)',
                borderBottom: '1px solid #14161c'
            }),
            el('div', {}, {
                height: '5px',
                width: '100%',
                background: 'repeating-linear-gradient(-45deg, #ffd166 0px, #ffd166 3px, #16181f 3px, #16181f 6px)',
                borderTop: '1px solid rgba(0, 0, 0, 0.75)',
                opacity: '0.92'
            })
        ]);

        const setGuardOpen = open => {
            if (isPoweringOff) return;
            isGuardOpen = open;
            if (guardAutoCloseTimer) {
                clearTimeout(guardAutoCloseTimer);
                guardAutoCloseTimer = null;
            }
            safetyCover.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)';
            safetyCover.style.pointerEvents = open ? 'auto' : 'none';
            if (open) {
                safetyCover.style.transform = 'perspective(110px) rotateX(76deg)';
                closeBtn.title = 'ARMED: Click rocker to shut off • Click/drag raised guard to close';
                guardAutoCloseTimer = setTimeout(() => {
                    if (!isPoweringOff) setGuardOpen(false);
                }, 4000);
            } else {
                safetyCover.style.transform = 'perspective(110px) rotateX(0deg)';
                closeBtn.title = 'Safety Guard: Click or drag UP to open (Esc)';
            }
        };

        const closeBtn = el('button', {
            type: 'button',
            title: 'Safety Guard: Click or drag UP to open (Esc)'
        }, {
            position: 'relative',
            width: '26px',
            alignSelf: 'stretch',
            padding: '2px',
            backgroundColor: '#0e1014',
            borderTop: '1px solid #16181f',
            borderLeft: '1px solid #16181f',
            borderRight: '1px solid #4e5466',
            borderBottom: '1px solid #4e5466',
            borderRadius: '5px',
            boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.95), 0 1px 0 rgba(255, 255, 255, 0.12)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'center',
            flexShrink: '0',
            outline: 'none',
            touchAction: 'none',
            overflow: 'visible'
        }, [rockerInner, safetyCover]);

        let switchDrag = null;
        closeBtn.addEventListener('pointerdown', e => {
            if (e.button !== 0 || isPoweringOff) return;
            e.preventDefault();
            e.stopPropagation();
            if (guardAutoCloseTimer) clearTimeout(guardAutoCloseTimer);

            const rect = closeBtn.getBoundingClientRect();
            const relY = e.clientY - rect.top;
            let stage = 'guard-open';
            if (isGuardOpen) {
                stage = (e.target === safetyCover || safetyCover.contains(e.target) || relY <= 15)
                    ? 'guard-close'
                : 'rocker';
            }

            switchDrag = { startY: e.clientY, dragged: false, stage, ratio: 0 };
            if (stage === 'rocker') {
                rockerInner.style.transition = 'transform 0.08s ease';
                rockerInner.style.transform = 'perspective(90px) rotateX(4deg) translateY(0px)';
            } else {
                safetyCover.style.transition = 'none';
            }
            closeBtn.style.cursor = 'grabbing';
            closeBtn.setPointerCapture(e.pointerId);
        });

        closeBtn.addEventListener('pointermove', e => {
            if (!switchDrag || isPoweringOff) return;
            const dy = e.clientY - switchDrag.startY;
            if (Math.abs(dy) >= 4) switchDrag.dragged = true;

            if (switchDrag.stage === 'guard-open') {
                const ratio = Math.max(0, Math.min(22, -dy)) / 22;
                switchDrag.ratio = ratio;
                safetyCover.style.transform = `perspective(110px) rotateX(${(ratio * 76).toFixed(1)}deg)`;
                if (ratio >= 0.55) {
                    switchDrag = null;
                    if (closeBtn.hasPointerCapture?.(e.pointerId)) closeBtn.releasePointerCapture(e.pointerId);
                    closeBtn.style.cursor = 'pointer';
                    setGuardOpen(true);
                }
            } else if (switchDrag.stage === 'guard-close') {
                const ratio = Math.max(0, Math.min(22, dy)) / 22;
                switchDrag.ratio = ratio;
                const deg = 76 * (1 - ratio);
                safetyCover.style.transform = `perspective(110px) rotateX(${deg.toFixed(1)}deg)`;
                if (ratio >= 0.55) {
                    switchDrag = null;
                    if (closeBtn.hasPointerCapture?.(e.pointerId)) closeBtn.releasePointerCapture(e.pointerId);
                    closeBtn.style.cursor = 'pointer';
                    setGuardOpen(false);
                }
            } else {
                rockerInner.style.transition = 'none';
                const ratio = Math.max(0, Math.min(20, dy)) / 20;
                switchDrag.ratio = ratio;
                const tiltDeg = 4 - ratio * 20;
                const shiftY = ratio * 2;
                rockerInner.style.transform = `perspective(90px) rotateX(${tiltDeg.toFixed(1)}deg) translateY(${shiftY.toFixed(1)}px)`;
            }
        });

        const endSwitchPointer = e => {
            if (!switchDrag) return;
            if (e?.pointerId !== undefined && closeBtn.hasPointerCapture?.(e.pointerId)) {
                closeBtn.releasePointerCapture(e.pointerId);
            }
            const { dragged, stage, ratio } = switchDrag;
            switchDrag = null;
            closeBtn.style.cursor = 'pointer';

            if (stage === 'guard-open') {
                setGuardOpen(!dragged);
            } else if (stage === 'guard-close') {
                setGuardOpen(dragged);
            } else if (!isPoweringOff) {
                const rect = closeBtn.getBoundingClientRect();
                const releasedInside = e && e.clientX >= rect.left - 4 && e.clientX <= rect.right + 4 && e.clientY >= rect.top - 4 && e.clientY <= rect.bottom + 4;
                if ((!dragged && releasedInside) || ratio >= 0.45) {
                    triggerPowerOff();
                } else {
                    rockerInner.style.transition = 'transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)';
                    rockerInner.style.transform = 'perspective(90px) rotateX(14deg) translateY(-1.5px)';
                    setGuardOpen(true);
                }
            }
        };
        closeBtn.addEventListener('pointerup', endSwitchPointer);
        closeBtn.addEventListener('pointercancel', endSwitchPointer);

        function syncResetButtonState() {
            const resetStatus = Dialogs.getResetCategoryStatus();
            const hasChanges = Object.values(resetStatus).some(Boolean);
            const baseName = State.activeBaselineName;
            resetBtn.disabled = !hasChanges;
            resetBtn.title = hasChanges
                ? `Revert modified categories back to ${baseName}`
                : `Everything already matches ${baseName}`;
        }

        function syncUndoRedoButtons() {
            undoBtn.disabled = !HistoryManager.canUndo;
            redoBtn.disabled = !HistoryManager.canRedo;
        }

        resetBtn.addEventListener('click', () => {
            if (RecolorBar.isToolMode) RecolorBar.close();
            const hasChanges = Object.values(Dialogs.getResetCategoryStatus()).some(Boolean);
            if (hasChanges) Dialogs.openResetDialog(() => syncAllUI(true));
        });
        undoBtn.addEventListener('click', () => HistoryManager.undo(() => syncAllUI(false)));
        redoBtn.addEventListener('click', () => HistoryManager.redo(() => syncAllUI(false)));
        presetsBtn.addEventListener('click', async () => {
            if (RecolorBar.isEditing) await RecolorBar.commit();
            else if (RecolorBar.isToolMode) RecolorBar.close();
            Dialogs.openPresetsDialog(() => syncAllUI(true), showWorkshopNotice, StampMode.enter);
        });
        let isApplyBtnHovered = false;
        const syncApplyExportButtonLabel = () => {
            if (!applyExportBtn || applyExportBtn.disabled) return;
            const modHeld = isApplyBtnHovered && (State.isShiftHeld || State.isAltHeld);
            applyExportBtn.textContent = modHeld
                ? 'Export...'
            : (applyExportBtn.dataset.defaultLabel || 'Apply →');
        };
        applyExportBtn.addEventListener('mouseenter', e => {
            isApplyBtnHovered = true;
            State.isShiftHeld = e.shiftKey && !isShiftWheelZooming;
            State.isAltHeld = e.altKey && !document.querySelector('[data-tp-submodal="true"]');
            syncApplyExportButtonLabel();
        });
        applyExportBtn.addEventListener('mouseleave', () => {
            isApplyBtnHovered = false;
            syncApplyExportButtonLabel();
        });

        const triggerApplyOrExport = async (forceManualDialog = false) => {
            if (RecolorBar.isEditing) await RecolorBar.commit();
            else if (RecolorBar.isToolMode) RecolorBar.close();
            CanvasEngine.rebuildComposite();
            const entries = await Dialogs.gatherExportableEntries();
            const unhosted = entries.filter(x => x.needsUpload);

            if (forceManualDialog || unhosted.length > 0) {
                const canAuto = typeof GM_xmlhttpRequest === 'function';
                Dialogs.openApplyExportDialog(entries, {
                    applyCustomTilesAsset,
                    onAppliedToProfile: cleanupModal,
                    autoStartUpload: !forceManualDialog && canAuto && unhosted.length > 0
                });
                return;
            }

            applyExportBtn.disabled = true;
            applyExportBtn.textContent = 'Applying...';
            const fieldValues = {};
            for (const entry of entries) {
                fieldValues[entry.formLabel] = entry.resolvedUrl || entry.fallbackUrl || '';
            }
            await ProfileSync.submitFieldValues(fieldValues);
            const appliedPresetName = (!Object.values(Dialogs.getResetCategoryStatus()).some(Boolean) && State.presetBaseline?.name)
            ? State.presetBaseline.name
            : (!State.isAnythingModified() && State.basePack?.slug !== Config.CUSTOM_SLUG ? State.basePack.name : '');
            try {
                if (appliedPresetName) localStorage.setItem('tp_rpg_mixer_active_name_v1', appliedPresetName);
                else localStorage.removeItem('tp_rpg_mixer_active_name_v1');
            } catch (_) {}
            window.dispatchEvent(new CustomEvent('tp-workshop-profile-applied', { detail: { name: appliedPresetName } }));
            cleanupModal();
        };
        applyExportBtn.addEventListener('click', e => {
            triggerApplyOrExport(Boolean(e.shiftKey || e.altKey));
        });
        applyExportBtn.addEventListener('contextmenu', e => {
            e.preventDefault();
            e.stopPropagation();
            triggerApplyOrExport(true);
        });

        const mainCanvas = el('canvas', { width: Config.COLS * Config.TILE_SIZE, height: Config.ROWS * Config.TILE_SIZE }, {
            display: 'block', width: '100%', height: 'auto', imageRendering: 'pixelated'
        });
        const mainCtx = mainCanvas.getContext('2d');
        const recolorArmPrompt = el('div', {
            text: '🖌 Click any tile, group, or extra to recolor (Shift+Click for single)'
        }, {
            position: 'absolute',
            left: '50%',
            bottom: '14px',
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(13, 27, 34, 0.94)',
            border: '1px solid #00e5ff',
            borderRadius: '5px',
            padding: '5px 12px',
            fontSize: '11.5px',
            fontWeight: '600',
            color: '#80f6ff',
            textShadow: '0 0 8px rgba(0, 229, 255, 0.5)',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.85), 0 0 10px rgba(0, 229, 255, 0.25)',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: '15',
            opacity: '1',
            transition: 'opacity 0.14s ease',
            display: 'none'
        });

        const canvasWrap = el('div', {}, {
            position: 'relative', alignSelf: 'center', padding: '7px', boxSizing: 'border-box',
            borderTop: '1px solid #12141a', borderLeft: '1px solid #12141a',
            borderRight: '1px solid #525869', borderBottom: '1px solid #525869',
            borderRadius: '6px', overflow: 'hidden',
            backgroundColor: '#121212', cursor: 'pointer', maxWidth: '100%',
            boxShadow: 'inset 0 3px 8px rgba(0, 0, 0, 0.94), inset 0 0 0 1px #08090c, 0 1px 0 rgba(255, 255, 255, 0.08)'
        }, [mainCanvas, recolorArmPrompt]);
        attachFileDropZone(canvasWrap, ['tiles.png'], async res => {
            await applyCustomTilesAsset({ url: res.dataUrl, img: res.img, label: res.fileName.replace(/\.png$/i, '') });
        });

        const tooltip = el('div', {}, {
            all: 'initial', position: 'fixed', left: '-9999px', top: '-9999px', pointerEvents: 'none',
            display: 'none', flexDirection: 'column', alignItems: 'center', gap: '6px', width: 'max-content',
            fontFamily: 'sans-serif', color: '#e5e5e5',
            backgroundColor: '#1a1d24',
            backgroundImage: 'linear-gradient(165deg, #232731 0%, #15171d 100%)',
            border: '1.5px solid #d4af37',
            borderRadius: '8px',
            padding: '9px 10px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.9), inset 0 1px 0 rgba(255,255,255,0.16), inset 0 0 0 1px rgba(0,0,0,0.65)',
            zIndex: '10002'
        });
        document.body.appendChild(tooltip);
        const prevBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        let lastInspectPointerY = null;

        function positionTooltip(e = null) {
            if (document.querySelector('[data-tp-submodal="true"]')) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }
            if (e && typeof e.clientY === 'number') lastInspectPointerY = e.clientY;
            tooltip.style.left = '0px';
            tooltip.style.top = '0px';
            const { width: w, height: h } = tooltip.getBoundingClientRect();

            const overPreview = Boolean(State.previewHoveredTarget);
            const shellRect = modalBevelShell.getBoundingClientRect();

            if (overPreview) {
                const refRect = previewCanvasWrap.getBoundingClientRect();
                const left = Math.max(8, refRect.left - w - 12);
                const anchorY = lastInspectPointerY !== null ? lastInspectPointerY : (refRect.top + refRect.height * 0.45);
                const top = Math.max(8, Math.min(window.innerHeight - h - 8, anchorY - Math.round(h * 0.45)));
                tooltip.style.left = `${left}px`;
                tooltip.style.top = `${top}px`;
                tooltip.style.visibility = 'visible';
                return;
            }

            if (StampMode.isActive) {
                const drawerRect = StampMode.drawer.getBoundingClientRect();
                const spaceAbove = Math.max(0, drawerRect.top - 10);
                const spaceBelow = Math.max(0, window.innerHeight - drawerRect.bottom - 10);
                const left = Math.max(8, Math.min(window.innerWidth - w - 8, shellRect.right + 12));
                let top;
                if (spaceAbove >= h + 6 && spaceAbove >= spaceBelow) {
                    top = Math.max(8, drawerRect.top - h - 8);
                } else if (spaceBelow >= h + 6) {
                    top = Math.min(window.innerHeight - h - 8, drawerRect.bottom + 8);
                } else if (spaceAbove > spaceBelow) {
                    top = 8;
                } else {
                    top = Math.max(8, window.innerHeight - h - 8);
                }
                tooltip.style.left = `${left}px`;
                tooltip.style.top = `${top}px`;
                tooltip.style.visibility = 'visible';
                return;
            }

            const left = Math.max(8, Math.min(window.innerWidth - w - 8, shellRect.right + 12));
            const anchorY = (!State.hoveredCell && !State.hoveredAnimInfo && RecolorBar.isEditing)
            ? (shellRect.top + shellRect.height * 0.42)
            : (lastInspectPointerY !== null ? lastInspectPointerY : (shellRect.top + shellRect.height * 0.42));
            const top = Math.max(8, Math.min(window.innerHeight - h - 8, anchorY - Math.round(h * 0.45)));
            tooltip.style.left = `${left}px`;
            tooltip.style.top = `${top}px`;
            tooltip.style.visibility = 'visible';
        }

        function buildSplitCompareRow(leftLabel, leftNode, rightLabel, rightNode, accentColor = '#00e5ff') {
            const makePane = (lbl, color, node) => el('div', {}, {
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px'
            }, [
                el('span', { text: lbl }, {
                    fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                    fontSize: '9px', fontWeight: '800', letterSpacing: '0.6px', color
                }),
                node
            ]);
            return el('div', {}, {
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px'
            }, [
                makePane(leftLabel, '#9aa2b8', leftNode),
                el('span', { text: '→' }, { fontSize: '13px', fontWeight: '700', color: accentColor, marginTop: '12px' }),
                makePane(rightLabel, accentColor, rightNode)
            ]);
        }

        function getActiveSelection() {
            if (!State.hoveredCell) return null;
            const col = State.hoveredCell.at(0);
            const row = State.hoveredCell.at(1);
            const group = cellToGroup.get(`${col},${row}`);
            if (!group) return null;

            const singleTarget = StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld; if (singleTarget) {
                const name = Config.SINGLE_TILE_NAMES[`${col},${row}`]
                || (col < 12 ? `Wall Tile (Row ${row + 1}, Col ${col + 1})` : `Tile (Row ${row + 1}, Col ${col + 1})`);
                return { id: `single_${col}_${row}`, title: name, cells: [Array.of(col, row)], isSingle: true };
            }
            return { id: group.id, title: group.name, cells: group.cells, isSingle: false };
        }

        function syncPreviewExternalHighlight() {
            const active = getActiveSelection();
            if (active && active.id !== 'walls') {
                MapPreview.setExternalHighlight({
                    cellKeys: new Set(active.cells.map(([x, y]) => `${x},${y}`)),
                    files: null,
                    isSingle: active.isSingle
                });
                return;
            }
            if (State.hoveredAnimInfo) {
                const { group, item, scope } = State.hoveredAnimInfo;
                const singleTarget = StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld;
                const targetFiles = singleTarget ? [item.file] : group.items.map(it => it.file);
                MapPreview.setExternalHighlight({
                    cellKeys: null,
                    files: new Set(targetFiles),
                    isSingle: singleTarget,
                    scope: singleTarget ? scope : null
                });
                return;
            }
            MapPreview.setExternalHighlight(null);
        }

        let savedFlashCells = null;
        let savedFlashExtraFiles = null;
        let savedFlashTimer = null;

        let workshopNoticeTimer = null;
        const workshopNotice = el('div', {}, {
            display: 'none', alignItems: 'center', justifyContent: 'space-between', gap: '10px',
            backgroundColor: '#362b16', border: '1px solid #8a6d28', borderRadius: '5px',
            padding: '6px 10px', marginBottom: '-6px', fontSize: '11px', color: '#ffd166', lineHeight: '1.35',
            width: `${Config.COLS * Config.TILE_SIZE}px`, maxWidth: '100%', boxSizing: 'border-box', cursor: 'pointer'
        });
        workshopNotice.title = 'Click to dismiss';
        workshopNotice.addEventListener('click', () => {
            workshopNotice.style.display = 'none';
            if (workshopNoticeTimer) clearTimeout(workshopNoticeTimer);
        });

        function showWorkshopNotice(msg, actionBtn = null, autoDismissMs = 5500) {
            if (!msg) return;
            workshopNotice.onclick = null;
            workshopNotice.innerHTML = '';
            workshopNotice.appendChild(el('span', { text: `⚠️ ${msg}` }, { flex: '1' }));
            if (actionBtn) workshopNotice.appendChild(actionBtn);
            workshopNotice.style.display = 'flex';
            if (workshopNoticeTimer) {
                clearTimeout(workshopNoticeTimer);
                workshopNoticeTimer = null;
            }
            if (autoDismissMs > 0) {
                workshopNoticeTimer = setTimeout(() => { workshopNotice.style.display = 'none'; }, autoDismissMs);
            }
        }

        Storage.setOnQuotaExceeded(() => {
            showWorkshopNotice('Browser storage limit reached—new edits work in this session, but save a Preset / Share Code or Apply before refreshing.');
        });

        function triggerTargetSavePulse({ cells = null, files = null }) {
            if (StampMode.isActive) return;
            if (savedFlashTimer) clearTimeout(savedFlashTimer);
            savedFlashCells = cells;
            savedFlashExtraFiles = files ? new Set(files) : null;
            redrawMainCanvas();
            refreshAnimHighlights();
            savedFlashTimer = setTimeout(() => {
                savedFlashCells = null;
                savedFlashExtraFiles = null;
                redrawMainCanvas();
                refreshAnimHighlights();
            }, 900);
        }

        function redrawMainCanvas() {
            const ctx = mainCtx;
            ctx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
            CanvasEngine.drawBackdrop(ctx, mainCanvas.width, mainCanvas.height);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            for (let x = 0; x <= Config.COLS; x++) {
                ctx.beginPath(); ctx.moveTo(x * Config.TILE_SIZE, 0); ctx.lineTo(x * Config.TILE_SIZE, mainCanvas.height); ctx.stroke();
            }
            for (let y = 0; y <= Config.ROWS; y++) {
                ctx.beginPath(); ctx.moveTo(0, y * Config.TILE_SIZE); ctx.lineTo(mainCanvas.width, y * Config.TILE_SIZE); ctx.stroke();
            }

            ctx.drawImage(CanvasEngine.compositeCanvas, 0, 0);

            const editInfo = RecolorBar.activeInfo;
            if (editInfo?.kind === 'cells' && editInfo.cells.length > 0) {
                const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 320);
                ctx.save();
                ctx.strokeStyle = `rgba(0, 229, 255, ${pulse.toFixed(2)})`;
                ctx.lineWidth = 2;
                CanvasEngine.strokePerimeter(ctx, editInfo.cells);
                if (editInfo.scopePulse) {
                    ctx.fillStyle = 'rgba(0, 229, 255, 0.24)';
                    editInfo.cells.forEach(([x, y]) => ctx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                }
                ctx.restore();

                if (editInfo.mixedCells?.length > 0) {
                    ctx.save();
                    ctx.strokeStyle = '#ffd166';
                    ctx.lineWidth = 2;
                    CanvasEngine.strokePerimeter(ctx, editInfo.mixedCells);
                    ctx.restore();
                }
            }

            if (savedFlashCells && savedFlashCells.length > 0) {
                ctx.fillStyle = 'rgba(92, 184, 92, 0.26)';
                savedFlashCells.forEach(([x, y]) => ctx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                ctx.strokeStyle = '#5cb85c';
                ctx.lineWidth = 2.5;
                CanvasEngine.strokePerimeter(ctx, savedFlashCells);
            }

            const active = getActiveSelection();
            if (active) {
                const isCloneNoOp = StampMode.isGhostActive
                && StampMode.isTargetAlreadyMatching({ kind: 'cells', cells: active.cells }, StampMode.effectiveSource);

                const showGhost = StampMode.isGhostActive
                && StampMode.sourceCanvas
                && !isCloneNoOp;

                if (showGhost) {
                    const T = Config.TILE_SIZE;
                    const srcC = StampMode.sourceCanvas;
                    ctx.save();
                    ctx.globalAlpha = 0.72;
                    active.cells.forEach(([x, y]) => {
                        ctx.drawImage(srcC, x * T, y * T, T, T, x * T, y * T, T, T);
                    });
                    ctx.restore();
                }

                const armedCyan = RecolorBar.isArmed && !showGhost;
                ctx.fillStyle = isCloneNoOp
                    ? 'rgba(140, 150, 175, 0.12)'
                : (armedCyan
                   ? 'rgba(0, 229, 255, 0.22)'
                   : (showGhost
                      ? (active.isSingle ? 'rgba(92, 184, 92, 0.12)' : 'rgba(212, 175, 55, 0.12)')
                      : (active.isSingle ? 'rgba(92, 184, 92, 0.25)' : 'rgba(212, 175, 55, 0.22)')));
                active.cells.forEach(([x, y]) => ctx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                ctx.strokeStyle = isCloneNoOp
                    ? '#7a8299'
                : (armedCyan ? '#00e5ff' : (active.isSingle ? '#7ee87e' : '#ffd700'));
                ctx.lineWidth = 2;
                CanvasEngine.strokePerimeter(ctx, active.cells);
            }

            const previewHit = State.previewHoveredTarget;
            if (!active && previewHit?.kind === 'cells') {
                ctx.fillStyle = previewHit.isSingle ? 'rgba(92, 184, 92, 0.22)' : 'rgba(212, 175, 55, 0.18)';
                previewHit.cells.forEach(([x, y]) => ctx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                ctx.strokeStyle = previewHit.isSingle ? '#7ee87e' : '#ffd700';
                ctx.lineWidth = 2;
                CanvasEngine.strokePerimeter(ctx, previewHit.cells);

                if (typeof previewHit.tx === 'number' && typeof previewHit.ty === 'number') {
                    const hx = previewHit.tx * Config.TILE_SIZE;
                    const hy = previewHit.ty * Config.TILE_SIZE;
                    ctx.fillStyle = 'rgba(0, 229, 255, 0.25)';
                    ctx.fillRect(hx, hy, Config.TILE_SIZE, Config.TILE_SIZE);
                    ctx.strokeStyle = '#00e5ff';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(hx + 2, hy + 2, Config.TILE_SIZE - 4, Config.TILE_SIZE - 4);
                }
            }
            if (StampMode.isActive) StampMode.redrawRefCanvas();
        }

        function buildInspectHeader(titleText, titleColor, sourceText, effectiveZoom = inspectZoom, atMax = false) {
            const zoomPct = Math.round(((effectiveZoom - 1.5) / 10.5) * 100);
            const zoomBadge = el('span', { text: atMax ? `${effectiveZoom.toFixed(1)}× MAX` : `${effectiveZoom.toFixed(1)}×` }, {
                fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                fontSize: '10px',
                fontWeight: '700',
                color: '#0e1a11',
                backgroundColor: atMax ? '#ffd166' : '#7ef28a',
                borderRadius: '3px',
                padding: '1px 5px',
                flexShrink: '0'
            });
            const meterTrack = el('div', {}, {
                width: '100%',
                height: '3px',
                backgroundColor: '#262932',
                borderRadius: '2px',
                overflow: 'hidden',
                marginTop: '3px'
            }, [
                el('div', {}, {
                    width: `${Math.max(0, Math.min(100, zoomPct))}%`,
                    height: '100%',
                    backgroundColor: atMax ? '#ffd166' : '#7ef28a',
                    transition: 'width 0.08s ease'
                })
            ]);
            return el('div', {}, { width: '100%', display: 'flex', flexDirection: 'column', gap: '2px' }, [
                el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }, [
                    el('div', { text: titleText }, { fontWeight: '700', color: titleColor, fontSize: '13px' }),
                    zoomBadge
                ]),
                el('div', { text: `Source: ${sourceText} • Scroll to zoom` }, { fontSize: '10.5px', color: '#bbb' }),
                meterTrack
            ]);
        }

        function getMaxExtraZoom(baseW, baseH, overPreview = false) {
            const availW = overPreview
            ? (previewCanvasWrap.getBoundingClientRect().left - 44)
            : (window.innerWidth - canvasWrap.getBoundingClientRect().right - 44);
            const availH = window.innerHeight * 0.78 - 64;
            const fitZoom = Math.min(availW / Math.max(1, baseW), availH / Math.max(1, baseH));
            return Math.max(1.5, Math.min(12.0, Math.floor(fitZoom * 2) / 2));
        }

        function renderCellsInspectCard(titleText, cells, isSingle, { beforeCanvas = null, leftLabel = 'BEFORE', rightLabel = 'AFTER', accentColor = '#00e5ff' } = {}) {
            const uniquePacks = new Set(cells.map(([x, y]) => {
                const val = State.cellAssignments[`${x},${y}`];
                return State.isCellCustom(val) ? 'Recolored' : (State.packs[val]?.name || 'Unknown');
            }));
            const sourceText = uniquePacks.size === 1 ? Array.from(uniquePacks)[0] : 'Mixed Packs';

            const isSplit = Boolean(beforeCanvas);
            const rightSpace = window.innerWidth - modalBevelShell.getBoundingClientRect().right - 44;
            const availW = isSplit ? Math.max(140, Math.floor((rightSpace - 36) / 2)) : Math.max(220, rightSpace);
            const availH = StampMode.isActive
            ? Math.max(120, Math.floor(window.innerHeight * 0.34))
            : Math.max(220, Math.floor(window.innerHeight * 0.74));
            const isLargeSplit = isSplit && cells.length >= 24;
            const minZoom = isLargeSplit ? 0.5 : 1.5;
            const targetZoom = isLargeSplit ? Math.min(inspectZoom, 0.5) : Math.max(1.5, inspectZoom);
            const maxDim = Math.min(availW, availH);
            const zoomScale = CanvasEngine.getPreviewScale(cells, maxDim, targetZoom);
            const atMax = zoomScale < targetZoom - 0.01 || targetZoom >= 12.0;
            if (zoomScale < inspectZoom && !isLargeSplit) {
                inspectZoom = Math.max(minZoom, Math.round(zoomScale * 10) / 10);
            }

            const borderColor = isSplit ? accentColor : (isSingle ? '#7ee87e' : '#d4af37');
            tooltip.style.borderColor = borderColor;
            tooltip.innerHTML = '';
            tooltip.appendChild(buildInspectHeader(titleText, borderColor, sourceText, zoomScale, atMax));

            const afterCanvas = CanvasEngine.renderCellsPreview(cells, CanvasEngine.compositeCanvas, zoomScale);
            afterCanvas.style.border = `1px solid ${isSplit ? accentColor : '#444'}`;
            afterCanvas.style.backgroundColor = '#1e1e1e';

            if (isSplit) {
                const prevC = CanvasEngine.renderCellsPreview(cells, beforeCanvas, zoomScale);
                prevC.style.border = '1px solid #444';
                prevC.style.backgroundColor = '#1e1e1e';
                tooltip.appendChild(buildSplitCompareRow(leftLabel, prevC, rightLabel, afterCanvas, accentColor));
            } else {
                tooltip.appendChild(afterCanvas);
            }

            tooltip.style.visibility = 'hidden';
            tooltip.style.display = 'flex';
        }

        function updateTooltipContent() {
            const active = getActiveSelection();
            const hasCloneDiff = Boolean(
                active && StampMode.isGhostActive && StampMode.sourceCanvas
                && !StampMode.isTargetAlreadyMatching({ kind: 'cells', cells: active.cells }, StampMode.effectiveSource)
            );
            if (!isInspectMode && !RecolorBar.isEditing && !hasCloneDiff) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }
            if (!active) {
                if (RecolorBar.isEditing) {
                    refreshPinnedRecolorInspect();
                } else {
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                }
                return;
            }

            const editInfo = RecolorBar.activeInfo;
            const editCellSet = editInfo?.kind === 'cells'
            ? new Set(editInfo.cells.map(([ex, ey]) => `${ex},${ey}`))
            : null;
            const isEditingThis = Boolean(
                editCellSet && active.cells.length > 0 && active.cells.every(([ax, ay]) => editCellSet.has(`${ax},${ay}`))
            );

            const isCloneDiff = StampMode.isGhostActive
            && StampMode.sourceCanvas
            && !StampMode.isTargetAlreadyMatching({ kind: 'cells', cells: active.cells }, StampMode.effectiveSource);

            if (isEditingThis && (editInfo.initialComposite || editInfo.unmodifiedComposite)) {
                renderCellsInspectCard(active.title, active.cells, active.isSingle, {
                    beforeCanvas: editInfo.initialComposite || editInfo.unmodifiedComposite,
                    leftLabel: 'BEFORE',
                    rightLabel: 'AFTER',
                    accentColor: '#00e5ff'
                });
            } else if (isCloneDiff) {
                const beforeSnap = document.createElement('canvas');
                beforeSnap.width = CanvasEngine.compositeCanvas.width;
                beforeSnap.height = CanvasEngine.compositeCanvas.height;
                beforeSnap.getContext('2d').drawImage(CanvasEngine.compositeCanvas, 0, 0);

                const tempAfter = document.createElement('canvas');
                tempAfter.width = beforeSnap.width;
                tempAfter.height = beforeSnap.height;
                const tCtx = tempAfter.getContext('2d');
                tCtx.drawImage(beforeSnap, 0, 0);
                const T = Config.TILE_SIZE;
                active.cells.forEach(([x, y]) => {
                    tCtx.clearRect(x * T, y * T, T, T);
                    tCtx.drawImage(StampMode.sourceCanvas, x * T, y * T, T, T, x * T, y * T, T, T);
                });

                const uniquePacks = new Set(active.cells.map(([x, y]) => {
                    const val = State.cellAssignments[`${x},${y}`];
                    return State.isCellCustom(val) ? 'Recolored' : (State.packs[val]?.name || 'Unknown');
                }));
                const sourceText = `${uniquePacks.size === 1 ? Array.from(uniquePacks)[0] : 'Mixed'} → ${StampMode.effectiveSource?.name || 'Clone'}`;
                const rightSpace = window.innerWidth - modalBevelShell.getBoundingClientRect().right - 44;
                const availW = Math.max(140, Math.floor((rightSpace - 36) / 2));
                const availH = Math.max(120, Math.floor(window.innerHeight * 0.34));
                const zoomScale = CanvasEngine.getPreviewScale(active.cells, Math.min(availW, availH), inspectZoom);
                const atMax = zoomScale < inspectZoom - 0.01 || inspectZoom >= 12.0;
                if (zoomScale < inspectZoom && active.cells.length < 24) {
                    inspectZoom = Math.max(1.5, Math.round(zoomScale * 10) / 10);
                }

                tooltip.style.borderColor = '#7ee87e';
                tooltip.innerHTML = '';
                tooltip.appendChild(buildInspectHeader(active.title, '#7ee87e', sourceText, zoomScale, atMax));

                const curC = CanvasEngine.renderCellsPreview(active.cells, beforeSnap, zoomScale);
                curC.style.border = '1px solid #444';
                curC.style.backgroundColor = '#1e1e1e';
                const cloneC = CanvasEngine.renderCellsPreview(active.cells, tempAfter, zoomScale);
                cloneC.style.border = '1px solid #7ee87e';
                cloneC.style.backgroundColor = '#1e1e1e';

                tooltip.appendChild(buildSplitCompareRow('CURRENT', curC, 'CLONE', cloneC, '#7ee87e'));
                tooltip.style.visibility = 'hidden';
                tooltip.style.display = 'flex';
            } else if (isInspectMode) {
                renderCellsInspectCard(active.title, active.cells, active.isSingle);
            } else if (RecolorBar.isEditing) {
                refreshPinnedRecolorInspect();
            }
        }

        function refreshPinnedRecolorInspect() {
            if (!RecolorBar.isEditing) return;
            const info = RecolorBar.activeInfo;
            if (!info) return;
            if (info.kind === 'cells' && info.cells.length > 0) {
                renderCellsInspectCard(info.title, info.cells, info.cells.length === 1, {
                    beforeCanvas: info.initialComposite || info.unmodifiedComposite,
                    leftLabel: 'BEFORE',
                    rightLabel: 'AFTER',
                    accentColor: '#00e5ff'
                });
                positionTooltip();
            } else if (info.kind === 'extra' && info.items?.length > 0) {
                const firstItem = info.items[0];
                const snapImg = info.extraSnapshots?.get(firstItem.file);
                const liveC = State.liveExtraCanvases[firstItem.file];
                const isSplats = firstItem.file === 'splats.png';
                const maxZ = getMaxExtraZoom(isSplats ? 340 : 110, 48, false);
                if (inspectZoom > maxZ) inspectZoom = maxZ;

                tooltip.style.borderColor = '#00e5ff';
                tooltip.innerHTML = '';
                tooltip.appendChild(buildInspectHeader(info.title, '#00e5ff', 'Live Recolor', inspectZoom, inspectZoom >= maxZ));

                const hPx = Math.round(44 * inspectZoom);
                const wPx = isSplats ? Math.round(hPx * 3.5) : hPx;
                const makeExtraBox = (url, isAnim, borderCol) => {
                    if (!url) return el('div', { text: 'Default' }, { width: `${wPx}px`, height: `${hPx}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1e1e1e', border: `1px solid ${borderCol}`, fontSize: '10px', color: '#777' });
                    if (isAnim) {
                        const d = el('div', { className: 'tp-mixer-anim-active' }, { width: `${wPx}px`, height: `${hPx}px`, border: `1px solid ${borderCol}`, backgroundColor: '#1e1e1e' });
                        setSafeBgUrl(d, url);
                        return d;
                    }
                    return el('img', { src: url }, { width: `${wPx}px`, height: `${hPx}px`, imageRendering: 'pixelated', border: `1px solid ${borderCol}`, background: '#1e1e1e' });
                };

                const isAnim = firstItem.file !== 'splats.png' && firstItem.file !== 'gravitywell.png';
                const beforeUrl = info.initialUrls?.get(firstItem.file) ?? snapImg?.src ?? '';
                const afterUrl = liveC ? liveC.toDataURL('image/png') : beforeUrl;
                tooltip.appendChild(buildSplitCompareRow(
                    'BEFORE',
                    makeExtraBox(beforeUrl, isAnim, '#444'),
                    'AFTER',
                    makeExtraBox(afterUrl, isAnim, '#00e5ff'),
                    '#00e5ff'
                ));
                tooltip.style.visibility = 'hidden';
                tooltip.style.display = 'flex';
                positionTooltip();
            }
        }

        const animBar = el('div', {}, {
            display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px',
            width: `${Config.COLS * Config.TILE_SIZE}px`, maxWidth: '100%', alignSelf: 'center'
        });
        const staticExtrasBar = el('div', {}, {
            display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px',
            width: `${Config.COLS * Config.TILE_SIZE}px`, maxWidth: '100%', alignSelf: 'center'
        });

        async function updateAnimTooltipContent() {
            if (!State.hoveredAnimInfo) return;
            const { group, item } = State.hoveredAnimInfo;
            const singleTarget = StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld;
            const scope = singleTarget ? State.hoveredAnimInfo.scope : null;
            const targets = singleTarget ? [item] : group.items;
            const isCloneDiff = StampMode.isGhostActive
            && !StampMode.isTargetAlreadyMatching({ kind: 'extra', items: targets, scope }, StampMode.effectiveSource);

            if (!isInspectMode && !isCloneDiff) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }
            tooltip.innerHTML = '';

            if (isCloneDiff) {
                const resolvedList = await Promise.all(targets.map(it => ImageLoader.resolveExtraAssignment(it.file)));
                const uniqueSources = new Set(resolvedList.map(r => r.sourceName));
                const sourceText = `${uniqueSources.size === 1 ? Array.from(uniqueSources)[0] : 'Mixed'} → ${StampMode.effectiveSource?.name || 'Clone'}`;
                const titleText = singleTarget
                ? `${item.label}${scope === 'cooldown' ? ' (Cooldown)' : (scope === 'active' ? ' (Active)' : '')}`
                    : group.name;

                const baseW = singleTarget ? (scope ? 40 : 86) : 216;
                const maxZ = getMaxExtraZoom(baseW, 44, false);
                if (inspectZoom > maxZ) inspectZoom = maxZ;

                tooltip.style.borderColor = '#7ee87e';
                tooltip.appendChild(buildInspectHeader(titleText, '#7ee87e', sourceText, inspectZoom, inspectZoom >= maxZ));

                const renderGroupOrItemPane = (urlGetter, borderCol) => {
                    if (singleTarget) {
                        const url = urlGetter(item);
                        if (!url) {
                            return el('div', { text: 'Default' }, {
                                width: `${Math.round((scope ? 40 : 86) * inspectZoom)}px`, height: `${Math.round(40 * inspectZoom)}px`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: '#1e1e1e', border: `1px dashed ${borderCol}`, fontSize: '10px', color: '#777'
                            });
                        }
                        const pxSize = `${Math.round(40 * inspectZoom)}px`;
                        const kids = [];
                        if (scope !== 'cooldown') {
                            const a = el('div', { className: 'tp-mixer-anim-active' }, { width: pxSize, height: pxSize });
                            setSafeBgUrl(a, url);
                            kids.push(a);
                        }
                        if (scope !== 'active') {
                            const b = el('div', { className: 'tp-mixer-anim-inactive' }, { width: pxSize, height: pxSize });
                            setSafeBgUrl(b, url);
                            kids.push(b);
                        }
                        return el('div', {}, { display: 'flex', gap: '4px', background: '#1e1e1e', border: `1px solid ${borderCol}`, padding: '3px' }, kids);
                    }
                    const pxSize = `${Math.round(28 * inspectZoom)}px`;
                    return el('div', {}, { display: 'flex', gap: '4px', background: '#1e1e1e', border: `1px solid ${borderCol}`, padding: '3px' }, group.items.map(it => {
                        const url = urlGetter(it);
                        if (!url) {
                            return el('div', { text: '—' }, { width: pxSize, height: pxSize, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', color: '#666' });
                        }
                        const a = el('div', { className: 'tp-mixer-anim-active' }, { width: pxSize, height: pxSize });
                        setSafeBgUrl(a, url);
                        return a;
                    }));
                };

                const curPane = renderGroupOrItemPane(it => resolvedList[targets.indexOf(it)]?.url || '', '#444');
                const clonePane = renderGroupOrItemPane(it => StampMode.getExtraPreviewUrl(it.file) || '', '#7ee87e');
                tooltip.appendChild(buildSplitCompareRow('CURRENT', curPane, 'CLONE', clonePane, '#7ee87e'));
                tooltip.style.display = 'flex';
                return;
            }

            if (State.isShiftHeld) {
                const scope = State.hoveredAnimInfo.scope;
                const scopeTag = scope === 'cooldown' ? ' (Cooldown)' : (scope === 'active' ? ' (Active)' : '');
                const resolved = await ImageLoader.resolveExtraAssignment(item.file);
                const baseW = (scope === 'all' || !scope) ? 86 : 40;
                const maxZ = getMaxExtraZoom(baseW, 40, false);
                if (inspectZoom > maxZ) inspectZoom = maxZ;

                tooltip.style.borderColor = '#7ee87e';
                tooltip.appendChild(buildInspectHeader(
                    `${item.label}${scopeTag} (${item.file})`,
                    '#7ee87e',
                    resolved.sourceName,
                    inspectZoom,
                    inspectZoom >= maxZ
                ));
                if (resolved.img) {
                    const pxSize = `${Math.round(40 * inspectZoom)}px`;
                    const rowChildren = [];
                    if (scope !== 'cooldown') {
                        const active = el('div', { className: 'tp-mixer-anim-active' }, { width: pxSize, height: pxSize });
                        setSafeBgUrl(active, resolved.url);
                        rowChildren.push(active);
                    }
                    if (scope !== 'active') {
                        const inactive = el('div', { className: 'tp-mixer-anim-inactive' }, { width: pxSize, height: pxSize });
                        setSafeBgUrl(inactive, resolved.url);
                        rowChildren.push(inactive);
                    }
                    tooltip.appendChild(el('div', {}, { display: 'flex', gap: '6px', background: '#1e1e1e', border: '1px solid #444', padding: '4px' }, rowChildren));
                }
            } else {
                const resolvedList = await Promise.all(group.items.map(it => ImageLoader.resolveExtraAssignment(it.file)));
                const uniqueSources = new Set(resolvedList.map(r => r.sourceName));
                const sourceText = uniqueSources.size === 1 ? Array.from(uniqueSources)[0] : 'Mixed Packs';
                const maxZ = getMaxExtraZoom(216, 40, false);
                if (inspectZoom > maxZ) inspectZoom = maxZ;

                tooltip.style.borderColor = '#d4af37';
                tooltip.appendChild(buildInspectHeader(
                    group.name,
                    '#ffd700',
                    sourceText,
                    inspectZoom,
                    inspectZoom >= maxZ
                ));

                const pxSize = `${Math.round(32 * inspectZoom)}px`;
                const pairsRow = el('div', {}, { display: 'flex', gap: '8px', justifyContent: 'center' });
                group.items.forEach((it, idx) => {
                    const res = resolvedList[idx];
                    const col = el('div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' });
                    if (!res.img) {
                        col.appendChild(el('div', { text: 'Default' }, {
                            width: '114px', height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: '#1e1e1e', border: '1px dashed #444', fontSize: '10px', color: '#777'
                        }));
                    } else {
                        const a = el('div', { className: 'tp-mixer-anim-active' }, { width: pxSize, height: pxSize });
                        const b = el('div', { className: 'tp-mixer-anim-inactive' }, { width: pxSize, height: pxSize });
                        setSafeBgUrl(a, res.url);
                        setSafeBgUrl(b, res.url);
                        col.appendChild(el('div', {}, { display: 'flex', gap: '2px', background: '#1e1e1e', border: '1px solid #444', padding: '2px' }, [a, b]));
                    }
                    col.appendChild(el('span', { text: it.short }, { fontSize: '10px', color: '#aaa' }));
                    pairsRow.appendChild(col);
                });
                tooltip.appendChild(pairsRow);
            }
            tooltip.style.display = 'flex';
        }

        function refreshAnimHighlights() {
            document.querySelectorAll('.tp-clone-extra-ghost').forEach(node => node.remove());

            const singleTarget = StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld;
            const pHit = State.previewHoveredTarget;
            const pExtraFile = pHit?.kind === 'extra' ? pHit.file : null;
            const pExtraGroup = pExtraFile ? Config.ANIMATED_GROUPS.find(g => g.items.some(it => it.file === pExtraFile)) : null;
            const editFiles = RecolorBar.activeInfo?.kind === 'extra' ? RecolorBar.activeInfo.files : null;

            const showExtraGhosts = StampMode.isGhostActive && State.hoveredAnimInfo;
            const ghostFiles = new Set();
            const noOpExtraFiles = new Set();
            let isNoOpExtraGroup = false;
            const ghostScope = (showExtraGhosts && singleTarget && State.hoveredAnimInfo.scope) ? State.hoveredAnimInfo.scope : null;
            if (showExtraGhosts) {
                const { group, item } = State.hoveredAnimInfo;
                const targets = singleTarget ? [item] : group.items;
                const alreadyMatches = StampMode.isTargetAlreadyMatching({ kind: 'extra', items: targets, scope: ghostScope }, StampMode.effectiveSource);
                if (alreadyMatches) {
                    if (singleTarget) noOpExtraFiles.add(item.file);
                    else isNoOpExtraGroup = true;
                } else {
                    targets.forEach(it => ghostFiles.add(it.file));
                }
            }

            document.querySelectorAll('.tp-anim-group-box').forEach(box => {
                const groupObj = Config.ANIMATED_GROUPS.find(g => g.id === box.dataset.groupId);
                const isFlashing = savedFlashExtraFiles && groupObj?.items.some(it => savedFlashExtraFiles.has(it.file));
                const isEditingGroup = editFiles && groupObj?.items.every(it => editFiles.has(it.file));
                const isDirect = State.hoveredAnimInfo && State.hoveredAnimInfo.group.id === box.dataset.groupId && !singleTarget;
                const isNoOpDirect = isDirect && isNoOpExtraGroup;
                const isPreviewGroup = pExtraGroup && pExtraGroup.id === box.dataset.groupId && !singleTarget;
                const armedHoverGroup = RecolorBar.isArmed && isDirect;
                box.classList.toggle('tp-recolor-active-box', Boolean(isEditingGroup && !isFlashing));
                box.style.borderColor = isFlashing ? '#5cb85c' : ((isEditingGroup || armedHoverGroup) ? '#00e5ff' : (isNoOpDirect ? '#7a8299' : ((isDirect || isPreviewGroup) ? '#ffd700' : '#444')));
                box.style.backgroundColor = isFlashing ? '#1a2d1a' : (armedHoverGroup ? '#122830' : (isNoOpDirect ? '#1b1d24' : ((isDirect || isPreviewGroup) ? '#232015' : '#141414')));
            });
            document.querySelectorAll('.tp-anim-item-box').forEach(itemBox => {
                const isFlashing = savedFlashExtraFiles?.has(itemBox.dataset.file);
                const isEditingItem = editFiles?.size === 1 && editFiles.has(itemBox.dataset.file);
                const isMixedSubItem = Boolean(RecolorBar.activeInfo?.mixedFiles?.has(itemBox.dataset.file));
                const isDirect = State.hoveredAnimInfo && State.hoveredAnimInfo.item.file === itemBox.dataset.file && singleTarget;
                const isNoOpDirect = isDirect && noOpExtraFiles.has(itemBox.dataset.file);
                const hoveredScope = isDirect ? State.hoveredAnimInfo.scope : null;
                const isPreviewItem = pExtraFile === itemBox.dataset.file;

                itemBox.classList.toggle('tp-recolor-active-box', Boolean(isEditingItem && !isFlashing));
                itemBox.style.borderColor = isFlashing ? '#5cb85c' : (isEditingItem ? '#00e5ff' : (isMixedSubItem ? '#ffd166' : ((isDirect && !hoveredScope) ? (isNoOpDirect ? '#7a8299' : '#7ee87e') : (isPreviewItem ? '#00e5ff' : '#2e313a'))));
                itemBox.style.backgroundColor = isFlashing ? '#1a2d1a' : ((isDirect && !hoveredScope) ? (isNoOpDirect ? '#262933' : '#1a2a1a') : (isPreviewItem ? '#122830' : '#373c4a'));

                const editScope = (editFiles && editFiles.has(itemBox.dataset.file)) ? (RecolorBar.activeInfo?.frameScope || 'all') : 'all';
                const pulseExtra = Boolean(RecolorBar.activeInfo?.scopePulse && editFiles?.has(itemBox.dataset.file));

                const activeSprite = itemBox.querySelector('.tp-mixer-anim-active');
                const inactiveSprite = itemBox.querySelector('.tp-mixer-anim-inactive');
                if (activeSprite) {
                    const showActOutline = (isDirect && hoveredScope === 'active') || (editScope === 'active' || (pulseExtra && editScope === 'all'));
                    activeSprite.style.outline = showActOutline ? `2px solid ${isDirect ? '#7ee87e' : '#00e5ff'}` : 'none';
                    activeSprite.style.outlineOffset = '-2px';
                }
                if (inactiveSprite) {
                    const showCdOutline = (isDirect && hoveredScope === 'cooldown') || (editScope === 'cooldown' || (pulseExtra && editScope === 'all'));
                    inactiveSprite.style.outline = showCdOutline ? `2px solid ${isDirect ? '#7ee87e' : '#00e5ff'}` : 'none';
                    inactiveSprite.style.outlineOffset = '-2px';
                }

                if (ghostFiles.has(itemBox.dataset.file)) {
                    const ghostUrl = StampMode.getExtraPreviewUrl(itemBox.dataset.file) || `/images/${itemBox.dataset.file}`;
                    const attachFrameGhost = (spriteEl, cls) => {
                        const well = spriteEl?.parentElement;
                        if (!well) return;
                        if (!well.style.position || well.style.position === 'static') well.style.position = 'relative';
                        const ghostDiv = el('div', { className: `tp-clone-extra-ghost ${cls}` }, {
                            position: 'absolute',
                            inset: '2px',
                            opacity: '0.78',
                            backgroundColor: '#121318',
                            pointerEvents: 'none',
                            zIndex: '2'
                        });
                        setSafeBgUrl(ghostDiv, ghostUrl);
                        well.appendChild(ghostDiv);
                    };
                    if (!ghostScope || ghostScope === 'active') attachFrameGhost(activeSprite, 'tp-mixer-anim-active');
                    if (!ghostScope || ghostScope === 'cooldown') attachFrameGhost(inactiveSprite, 'tp-mixer-anim-inactive');
                }
            });
            document.querySelectorAll('.tp-static-extra-box').forEach(slotBox => {
                const isGw = slotBox.dataset.file === 'gravitywell.png';
                const isFlashing = savedFlashExtraFiles?.has(slotBox.dataset.file);
                const isEditingStatic = editFiles?.has(slotBox.dataset.file);
                slotBox.classList.toggle('tp-recolor-active-box', Boolean(isEditingStatic && !isFlashing));
                slotBox.style.borderColor = isFlashing ? '#5cb85c' : (isEditingStatic ? '#00e5ff' : (isGw ? '#4c5161' : '#444'));
                slotBox.style.backgroundColor = isFlashing ? '#1a2d1a' : (isGw ? '#262932' : '#141414');
            });
            if (StampMode.isActive) StampMode.redrawRefCanvas();
        }

        function attachFileDropZone(targetEl, expectedFiles, onDropSuccess) {
            const file0 = expectedFiles[0];
            const exp = Config.EXPECTED_DIMENSIONS?.[file0];
            const dimStr = exp ? ` (${exp.w}×${exp.h})` : '';
            const labelText = `Drop ${file0}${dimStr}`;

            const overlay = el('div', { text: labelText }, {
                position: 'absolute', inset: '0', backgroundColor: 'rgba(20, 28, 38, 0.88)',
                border: '2px dashed #ffd700', borderRadius: '4px', color: '#ffd700',
                fontSize: '11px', fontWeight: '700', display: 'none', alignItems: 'center',
                justifyContent: 'center', textAlign: 'center', padding: '4px', pointerEvents: 'none', zIndex: '20'
            });

            if (!targetEl.style.position || targetEl.style.position === 'static') {
                targetEl.style.position = 'relative';
            }
            targetEl.appendChild(overlay);

            let dragDepth = 0;
            targetEl.addEventListener('dragenter', e => {
                if (!e.dataTransfer?.types?.includes('Files')) return;
                e.preventDefault();
                e.stopPropagation();
                dragDepth++;
                overlay.style.display = 'flex';
            });
            targetEl.addEventListener('dragover', e => {
                if (!e.dataTransfer?.types?.includes('Files')) return;
                e.preventDefault();
                e.stopPropagation();
                e.dataTransfer.dropEffect = 'copy';
            });
            targetEl.addEventListener('dragleave', e => {
                e.stopPropagation();
                dragDepth = Math.max(0, dragDepth - 1);
                if (dragDepth === 0) overlay.style.display = 'none';
            });
            targetEl.addEventListener('drop', async e => {
                e.preventDefault();
                e.stopPropagation();
                dragDepth = 0;
                overlay.style.display = 'none';

                const file = e.dataTransfer?.files?.[0];
                if (!file) return;
                const res = await ImageLoader.loadLocalImageFile(file);
                if (!res.ok) { alert(res.error); return; }

                const dimCheck = ImageLoader.checkFileDimensions(expectedFiles[0], res.img);
                if (!dimCheck.ok) { alert(dimCheck.message); return; }

                if (RecolorBar.isToolMode) RecolorBar.close();
                await onDropSuccess(res);
            });
        }

        function refreshBottomBars() {
            animBar.innerHTML = '';

            Config.ANIMATED_GROUPS.forEach(group => {
                const isAllDefault = group.items.every(item => State.extraAssignments[item.file] === null);
                const groupBox = el('div', { className: 'tp-anim-group-box', 'data-group-id': group.id });

                const getHoveredInfo = e => {
                    const hoveredCard = e.target.closest('.tp-anim-item-box');
                    const item = hoveredCard
                    ? (group.items.find(it => it.file === hoveredCard.dataset.file) || group.items[0])
                    : group.items[0];
                    const scope = e.target.closest('.tp-mixer-anim-inactive')
                    ? 'cooldown'
                    : (e.target.closest('.tp-mixer-anim-active') ? 'active' : null);
                    return { item, scope };
                };

                groupBox.addEventListener('mousemove', e => {
                    const { item: targetItem, scope: targetScope } = getHoveredInfo(e);
                    const changed = !State.hoveredAnimInfo
                    || State.hoveredAnimInfo.group.id !== group.id
                    || State.hoveredAnimInfo.item.file !== targetItem.file
                    || State.hoveredAnimInfo.scope !== targetScope
                    || e.shiftKey !== State.isShiftHeld;

                    State.isShiftHeld = e.shiftKey && !isShiftWheelZooming;
                    State.hoveredAnimInfo = { group, item: targetItem, scope: targetScope };

                    if (changed) {
                        refreshAnimHighlights();
                        updateAnimTooltipContent();
                        syncPreviewExternalHighlight();
                    }
                    positionTooltip(e);
                });

                groupBox.addEventListener('mouseleave', () => {
                    State.hoveredAnimInfo = null;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    refreshAnimHighlights();
                    syncPreviewExternalHighlight();
                });

                groupBox.addEventListener('click', e => {
                    e.stopPropagation();
                    State.isShiftHeld = e.shiftKey;
                    const { item: targetItem, scope: rawScope } = getHoveredInfo(e);
                    const singleTarget = StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld;
                    const clickedScope = (singleTarget && rawScope) ? rawScope : undefined;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    const targets = singleTarget ? [targetItem] : group.items;
                    const scopeTag = (singleTarget && clickedScope)
                    ? (clickedScope === 'cooldown' ? ' (Cooldown)' : ' (Active)')
                    : '';
                    const label = singleTarget ? `${targetItem.label}${scopeTag}` : group.name;

                    if (StampMode.isActive) {
                        StampMode.stampTarget({ kind: 'extra', title: label, items: targets, scope: singleTarget ? clickedScope : null }, { x: e.clientX, y: e.clientY });
                        return;
                    }
                    if (e.altKey) {
                        triggerAltClone({ kind: 'extra', title: label, items: targets, scope: singleTarget ? clickedScope : null }, { x: e.clientX, y: e.clientY });
                        return;
                    }
                    if (RecolorBar.isToolMode) {
                        RecolorBar.openForTarget({ kind: 'extra', title: label, items: targets, initialScope: clickedScope }, { x: e.clientX, y: e.clientY });
                        return;
                    }
                    Dialogs.openExtraPickerSubwindow(
                        label,
                        targets,
                        false,
                        () => syncAllUI(true),
                        () => RecolorBar.openForTarget({ kind: 'extra', title: label, items: targets, initialScope: clickedScope }),
                        singleTarget ? clickedScope : null
                    );
                });

                groupBox.addEventListener('contextmenu', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (StampMode.isActive) {
                        StampMode.exit();
                        return;
                    }
                    if (RecolorBar.isArmed) {
                        RecolorBar.setToolMode(false);
                        return;
                    }
                    State.isShiftHeld = e.shiftKey;
                    const { item: targetItem, scope: rawScope } = getHoveredInfo(e);
                    const clickedScope = (State.isShiftHeld && rawScope) ? rawScope : undefined;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    const targets = State.isShiftHeld ? [targetItem] : group.items;
                    const label = State.isShiftHeld ? targetItem.label : group.name;
                    RecolorBar.openForTarget({ kind: 'extra', title: label, items: targets, initialScope: clickedScope }, { x: e.clientX, y: e.clientY });
                });

                if (isAllDefault) {
                    Object.assign(groupBox.style, {
                        backgroundColor: '#232631',
                        borderTop: '1px solid #0b0c10', borderLeft: '1px solid #0b0c10',
                        borderRight: '1px solid #4c5263', borderBottom: '1px solid #4c5263',
                        borderRadius: '6px', padding: '6px 10px', minHeight: '46px', display: 'flex', alignItems: 'center',
                        justifyContent: 'space-between', gap: '10px', cursor: 'pointer',
                        boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.92), 0 1px 0 rgba(255, 255, 255, 0.08)'
                    });

                    attachFileDropZone(groupBox, group.items.map(it => it.file), async res => {
                        group.items.forEach(it => { State.extraAssignments[it.file] = res.dataUrl; State.clearExtraRecolor(it.file); });
                        syncAllUI(true);
                    });

                    groupBox.append(
                        el('div', { text: group.name }, { fontSize: '12px', fontWeight: '600', color: '#ddd', textShadow: '0 -1px 0 rgba(0, 0, 0, 0.9)' }),
                        el('div', { text: 'Default (TagPro Vanilla)' }, { fontSize: '11px', color: '#777' })
                    );
                    animBar.appendChild(groupBox);
                    return;
                }

                Object.assign(groupBox.style, {
                    backgroundColor: '#121318',
                    borderTop: '1px solid #0b0c10', borderLeft: '1px solid #0b0c10',
                    borderRight: '1px solid #4c5263', borderBottom: '1px solid #4c5263',
                    borderRadius: '6px', padding: '6px', display: 'flex', flexDirection: 'column', gap: '5px', cursor: 'pointer',
                    boxShadow: 'inset 0 2px 7px rgba(0, 0, 0, 0.94), 0 1px 0 rgba(255, 255, 255, 0.08)'
                });

                const itemsRow = el('div', {}, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' });
                group.items.forEach(item => {
                    const makeSpecimenWell = spriteEl => el('div', { className: 'tp-specimen-well' }, {
                        aspectRatio: '1 / 1',
                        padding: '2px',
                        borderRadius: '3px',
                        backgroundColor: '#121318',
                        borderTop: '1px solid #08090c',
                        borderLeft: '1px solid #08090c',
                        borderRight: '1px solid #596073',
                        borderBottom: '1px solid #596073',
                        boxShadow: 'inset 0 1px 4px rgba(0, 0, 0, 0.92)',
                        boxSizing: 'border-box',
                        display: 'flex'
                    }, [spriteEl]);

                    const activeDiv = el('div', { className: 'tp-mixer-anim-active' }, { width: '100%', height: '100%' });
                    const inactiveDiv = el('div', { className: 'tp-mixer-anim-inactive' }, { width: '100%', height: '100%' });
                    const caption = el('div', { text: item.short }, { fontSize: '10px', color: '#aeb5c7' });
                    const pair = el('div', {}, {
                        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '3px', width: '100%', position: 'relative'
                    }, [makeSpecimenWell(activeDiv), makeSpecimenWell(inactiveDiv)]);

                    const renderDefaultSlot = () => {
                        activeDiv.style.backgroundColor = '#181818';
                        inactiveDiv.style.backgroundColor = '#181818';
                        caption.style.color = '#666';
                        pair.appendChild(el('div', { text: 'Default' }, {
                            position: 'absolute', inset: '0', display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '10px', color: '#666', pointerEvents: 'none'
                        }));
                    };

                    ImageLoader.resolveExtraAssignment(item.file).then(res => {
                        if (res.img) {
                            setSafeBgUrl(activeDiv, res.url);
                            setSafeBgUrl(inactiveDiv, res.url);
                        } else {
                            if (State.extraAssignments[item.file] !== null) State.extraAssignments[item.file] = null;
                            renderDefaultSlot();
                        }
                    });

                    const itemBox = el('div', { className: 'tp-anim-item-box', 'data-file': item.file }, {
                        backgroundColor: '#373c4a',
                        backgroundImage: 'linear-gradient(160deg, #454b5c 0%, #313542 58%, #282b36 100%)',
                        border: '1px solid',
                        borderColor: '#7a8299 #14161c #101217 #687085',
                        borderRadius: '4px', padding: '4px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: '3px',
                        boxShadow: '0 3px 7px rgba(0, 0, 0, 0.92), 0 1px 2px rgba(0, 0, 0, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.2)'
                    }, [pair, caption]);

                    attachFileDropZone(itemBox, [item.file], async res => {
                        State.extraAssignments[item.file] = res.dataUrl;
                        State.clearExtraRecolor(item.file);
                        syncAllUI(true);
                    });

                    itemsRow.appendChild(itemBox);
                });

                groupBox.append(
                    el('div', { text: group.name }, { fontSize: '11px', fontWeight: '600', color: '#ccc', textAlign: 'center' }),
                    itemsRow
                );
                animBar.appendChild(groupBox);
            });

            staticExtrasBar.innerHTML = '';
            Config.STATIC_EXTRAS.forEach(item => {
                const thumbHolder = el('div', {}, {
                    flex: '1', height: '46px', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden'
                });

                ImageLoader.resolveExtraAssignment(item.file).then(res => {
                    thumbHolder.innerHTML = '';
                    if (!res.img) {
                        if (State.extraAssignments[item.file] !== null) State.extraAssignments[item.file] = null;
                        thumbHolder.appendChild(el('span', { text: 'Default (TagPro Vanilla)' }, { fontSize: '11px', color: '#777' }));
                        return;
                    }
                    const isSplats = item.file === 'splats.png';
                    const isGw = item.file === 'gravitywell.png';
                    const thumb = el('div', {}, {
                        width: '100%',
                        height: '100%',
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        imageRendering: 'pixelated'
                    });
                    setSafeBgUrl(thumb, res.url);

                    const thumbWell = el('div', { className: 'tp-specimen-well' }, {
                        height: '44px',
                        width: isSplats ? '158px' : '44px',
                        padding: '2px',
                        borderRadius: '4px',
                        backgroundColor: '#121318',
                        borderTop: '1px solid #08090c',
                        borderLeft: '1px solid #08090c',
                        borderRight: '1px solid #596073',
                        borderBottom: '1px solid #596073',
                        boxShadow: 'inset 0 1px 4px rgba(0, 0, 0, 0.92)',
                        boxSizing: 'border-box',
                        flexShrink: '0',
                        display: 'flex'
                    }, [thumb]);

                    thumbHolder.appendChild(thumbWell);
                    syncSpecimenWellBackdrops();
                });

                const labelCol = el('div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3px' }, [
                    el('div', { text: item.label }, { fontSize: '12px', fontWeight: '600', color: '#ddd' }),
                    item.badge ? el('span', { text: item.badge, title: item.legacyNote || '' }, {
                        fontSize: '10px', fontWeight: '600', color: '#ffd166',
                        backgroundColor: '#362b16', border: '1px solid #8a6d28',
                        borderRadius: '3px', padding: '1px 5px'
                    }) : null
                ]);

                const isLegacyGw = item.file === 'gravitywell.png';
                const baseSlotBg = isLegacyGw ? '#282c38' : '#232631';
                const slotBox = el('div', { className: 'tp-static-extra-box', 'data-file': item.file }, {
                    backgroundColor: baseSlotBg,
                    borderTop: '1px solid #0b0c10', borderLeft: '1px solid #0b0c10',
                    borderRight: '1px solid #4c5263', borderBottom: '1px solid #4c5263',
                    borderRadius: '6px',
                    padding: '6px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer',
                    boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.92), 0 1px 0 rgba(255, 255, 255, 0.08)',
                    opacity: isLegacyGw ? '0.86' : '1'
                }, [
                    labelCol,
                    thumbHolder
                ]);

                const getSplatsSubScope = e => {
                    if (item.file !== 'splats.png') return null;
                    const singleTarget = StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld;
                    if (!singleTarget) return null;
                    const well = thumbHolder.querySelector('.tp-specimen-well');
                    const r = (well || slotBox).getBoundingClientRect();
                    return (e.clientY - r.top) < (r.height * 0.5) ? 'active' : 'cooldown';
                };

                const updateSplatsHoverUI = async e => {
                    const subScope = getSplatsSubScope(e);
                    const isSub = Boolean(subScope);
                    const isNoOpStatic = StampMode.isGhostActive
                    && StampMode.isTargetAlreadyMatching({ kind: 'extra', items: [item], scope: subScope }, StampMode.effectiveSource);
                    const scopeTitle = subScope === 'active' ? 'Red Splats' : (subScope === 'cooldown' ? 'Blue Splats' : item.label);
                    slotBox.style.borderColor = isNoOpStatic ? '#7a8299' : (isSub ? '#7ee87e' : '#ffd700');
                    slotBox.style.backgroundColor = isNoOpStatic ? '#1b1d24' : (isSub ? '#1a2a1a' : '#232015');

                    const well = thumbHolder.querySelector('.tp-specimen-well');
                    if (well) {
                        well.querySelectorAll('.tp-splat-half-ring').forEach(n => n.remove());
                        if (isSub) {
                            if (!well.style.position || well.style.position === 'static') well.style.position = 'relative';
                            well.appendChild(el('div', { className: 'tp-splat-half-ring' }, {
                                position: 'absolute',
                                left: '2px',
                                right: '2px',
                                top: subScope === 'active' ? '2px' : '50%',
                                height: 'calc(50% - 2px)',
                                border: '2px solid #7ee87e',
                                boxSizing: 'border-box',
                                pointerEvents: 'none',
                                zIndex: '3'
                            }));
                        }
                    }

                    MapPreview.setExternalHighlight({ cellKeys: null, files: new Set([item.file]), isSingle: isSub, scope: subScope });

                    slotBox.querySelectorAll('.tp-clone-extra-ghost').forEach(n => n.remove());
                    if (StampMode.isGhostActive && !StampMode.isTargetAlreadyMatching({ kind: 'extra', items: [item], scope: subScope }, StampMode.effectiveSource)) {
                        const ghostUrl = StampMode.getExtraPreviewUrl(item.file);
                        const isSplats = item.file === 'splats.png';
                        if (well) {
                            if (!well.style.position || well.style.position === 'static') well.style.position = 'relative';
                            const ghostOverlay = el('div', { className: 'tp-clone-extra-ghost' }, {
                                position: 'absolute',
                                left: '2px',
                                right: '2px',
                                top: subScope === 'cooldown' ? '50%' : '2px',
                                height: subScope ? 'calc(50% - 2px)' : 'calc(100% - 4px)',
                                opacity: '0.82',
                                backgroundColor: '#121318',
                                backgroundSize: subScope ? '100% 200%' : '100% 100%',
                                backgroundPosition: subScope === 'cooldown' ? '0 100%' : '0 0',
                                backgroundRepeat: 'no-repeat',
                                imageRendering: 'pixelated',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '10px',
                                color: '#9aa2b8',
                                pointerEvents: 'none',
                                zIndex: '2'
                            });
                            if (ghostUrl) setSafeBgUrl(ghostOverlay, ghostUrl);
                            else ghostOverlay.textContent = 'Default';
                            well.appendChild(ghostOverlay);
                        } else if (ghostUrl) {
                            const ghostWell = el('div', { className: 'tp-clone-extra-ghost' }, {
                                height: '44px',
                                width: isSplats ? '158px' : '44px',
                                padding: '2px',
                                borderRadius: '4px',
                                backgroundColor: '#121318',
                                border: '1px dashed #7ee87e',
                                boxSizing: 'border-box',
                                opacity: '0.82',
                                marginLeft: '8px',
                                flexShrink: '0',
                                pointerEvents: 'none'
                            }, [
                                el('div', {}, {
                                    width: '100%',
                                    height: '100%',
                                    backgroundImage: `url("${ghostUrl.replace(/"/g, '\\"')}")`,
                                    backgroundSize: '100% 100%',
                                    backgroundRepeat: 'no-repeat',
                                    imageRendering: 'pixelated'
                                })
                            ]);
                            thumbHolder.appendChild(ghostWell);
                        }
                    }

                    const isCloneDiff = StampMode.isGhostActive
                    && !StampMode.isTargetAlreadyMatching({ kind: 'extra', items: [item], scope: subScope }, StampMode.effectiveSource);

                    if (!isInspectMode && !isCloneDiff) return;
                    tooltip.style.borderColor = isSub ? '#7ee87e' : '#d4af37';
                    tooltip.innerHTML = '';

                    const isSplats = item.file === 'splats.png';
                    const maxZ = getMaxExtraZoom(isSplats ? 168 : 48, subScope ? 24 : 48, false);
                    if (inspectZoom > maxZ) inspectZoom = maxZ;

                    const res = await ImageLoader.resolveExtraAssignment(item.file);

                    const hPx = Math.round((subScope ? 24 : 48) * inspectZoom);
                    const wPx = isSplats ? Math.round((subScope ? hPx * 7 : hPx * 3.5)) : hPx;

                    const makeStaticPane = (imgObj, urlStr, borderCol) => {
                        if (!imgObj || !urlStr) {
                            return el('div', { text: 'Default' }, {
                                width: `${wPx}px`, height: `${hPx}px`,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: '#1e1e1e', border: `1px dashed ${borderCol === '#00e5ff' || borderCol === '#7ee87e' ? borderCol : '#555'}`,
                                fontSize: '11px', color: '#777', fontStyle: 'italic', boxSizing: 'border-box'
                            });
                        }
                        if (subScope) {
                            const halfH = Math.floor(imgObj.naturalHeight / 2);
                            const sy = subScope === 'cooldown' ? halfH : 0;
                            const crop = document.createElement('canvas');
                            crop.width = imgObj.naturalWidth;
                            crop.height = halfH;
                            crop.getContext('2d').drawImage(imgObj, 0, sy, imgObj.naturalWidth, halfH, 0, 0, imgObj.naturalWidth, halfH);
                            Object.assign(crop.style, { width: `${wPx}px`, height: `${hPx}px`, imageRendering: 'pixelated', border: `1px solid ${borderCol}`, background: '#1e1e1e' });
                            return crop;
                        }
                        return el('img', { src: urlStr }, {
                            width: `${wPx}px`, height: `${hPx}px`, imageRendering: 'pixelated',
                            border: `1px solid ${borderCol}`, background: '#1e1e1e'
                        });
                    };

                    if (isCloneDiff) {
                        const cloneUrl = StampMode.getExtraPreviewUrl(item.file);
                        const cloneImg = (cloneUrl && subScope) ? await ImageLoader.loadExternalCORS(cloneUrl) : (cloneUrl ? true : null);
                        const sourceText = `${res.sourceName} → ${StampMode.effectiveSource?.name || 'Clone'}`;
                        tooltip.style.borderColor = '#7ee87e';
                        tooltip.appendChild(buildInspectHeader(
                            `${scopeTitle} (${item.file})`,
                            '#7ee87e',
                            sourceText,
                            inspectZoom,
                            inspectZoom >= maxZ
                        ));
                        tooltip.appendChild(buildSplitCompareRow(
                            'CURRENT',
                            makeStaticPane(res.img, res.url, '#444'),
                            'CLONE',
                            makeStaticPane(cloneImg, cloneUrl, '#7ee87e'),
                            '#7ee87e'
                        ));
                    } else {
                        tooltip.appendChild(buildInspectHeader(
                            `${scopeTitle} (${item.file})`,
                            isSub ? '#7ee87e' : '#ffd700',
                            res.sourceName,
                            inspectZoom,
                            inspectZoom >= maxZ
                        ));
                        tooltip.appendChild(makeStaticPane(res.img, res.url, '#444'));
                    }
                    tooltip.style.display = 'flex';
                    positionTooltip(e);
                };

                slotBox.addEventListener('mouseenter', e => {
                    State.isShiftHeld = e.shiftKey && !isShiftWheelZooming;
                    updateSplatsHoverUI(e);
                });

                let lastSplatSubScope = undefined;
                slotBox.addEventListener('mousemove', e => {
                    State.isShiftHeld = e.shiftKey && !isShiftWheelZooming;
                    const nextSub = getSplatsSubScope(e);
                    if (nextSub !== lastSplatSubScope) {
                        lastSplatSubScope = nextSub;
                        updateSplatsHoverUI(e);
                    } else {
                        positionTooltip(e);
                    }
                });
                slotBox.addEventListener('mouseleave', () => {
                    lastSplatSubScope = undefined;
                    slotBox.querySelectorAll('.tp-clone-extra-ghost, .tp-splat-half-ring').forEach(n => n.remove());
                    slotBox.style.borderColor = '#0b0c10 #4c5263 #4c5263 #0b0c10';
                    slotBox.style.backgroundColor = baseSlotBg;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    MapPreview.setExternalHighlight(null);
                });
                slotBox.addEventListener('click', e => {
                    State.isShiftHeld = e.shiftKey;
                    const subScope = getSplatsSubScope(e);
                    const scopeTitle = subScope === 'active' ? 'Red Splats' : (subScope === 'cooldown' ? 'Blue Splats' : item.label);
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    MapPreview.setExternalHighlight(null);
                    if (StampMode.isActive) {
                        StampMode.stampTarget({ kind: 'extra', title: scopeTitle, items: [item], scope: subScope }, { x: e.clientX, y: e.clientY });
                        return;
                    }
                    if (e.altKey) {
                        triggerAltClone({ kind: 'extra', title: scopeTitle, items: [item], scope: subScope }, { x: e.clientX, y: e.clientY });
                        return;
                    }
                    if (RecolorBar.isToolMode) {
                        RecolorBar.openForTarget({ kind: 'extra', title: scopeTitle, items: [item], initialScope: subScope || undefined }, { x: e.clientX, y: e.clientY });
                        return;
                    }
                    Dialogs.openExtraPickerSubwindow(
                        scopeTitle,
                        [item],
                        true,
                        () => syncAllUI(true),
                        () => RecolorBar.openForTarget({ kind: 'extra', title: scopeTitle, items: [item], initialScope: subScope || undefined }),
                        subScope
                    );
                });
                slotBox.addEventListener('contextmenu', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (StampMode.isActive) {
                        StampMode.exit();
                        return;
                    }
                    if (RecolorBar.isArmed) {
                        RecolorBar.setToolMode(false);
                        return;
                    }
                    State.isShiftHeld = e.shiftKey;
                    const subScope = getSplatsSubScope(e);
                    const scopeTitle = subScope === 'active' ? 'Red Splats' : (subScope === 'cooldown' ? 'Blue Splats' : item.label);
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    MapPreview.setExternalHighlight(null);
                    RecolorBar.openForTarget({ kind: 'extra', title: scopeTitle, items: [item], initialScope: subScope || undefined }, { x: e.clientX, y: e.clientY });
                });
                attachFileDropZone(slotBox, [item.file], async res => {
                    State.extraAssignments[item.file] = res.dataUrl;
                    State.clearExtraRecolor(item.file);
                    syncAllUI(true);
                });

                staticExtrasBar.appendChild(slotBox);
            });
            syncSpecimenWellBackdrops();
            if (typeof RecolorBar !== 'undefined') RecolorBar.syncCursors();
        }

        const onKeyChange = e => {
            const hasSubModal = Boolean(document.querySelector('[data-tp-submodal="true"]'));
            if (e.key === 'Alt' && !hasSubModal) {
                e.preventDefault();
            }
            if (e.altKey !== State.isAltHeld) {
                State.isAltHeld = e.altKey && !hasSubModal;
                syncApplyExportButtonLabel();
                RecolorBar.syncCursors();
                if (State.hoveredCell) redrawMainCanvas();
                if (State.hoveredAnimInfo) refreshAnimHighlights();
            }
            const effectiveShift = e.shiftKey && !isShiftWheelZooming;
            if (effectiveShift !== State.isShiftHeld) {
                State.isShiftHeld = effectiveShift;
                syncApplyExportButtonLabel();
                if (State.hoveredCell) {
                    redrawMainCanvas();
                    updateTooltipContent();
                    positionTooltip();
                    syncPreviewExternalHighlight();
                }
                if (State.hoveredAnimInfo) {
                    refreshAnimHighlights();
                    updateAnimTooltipContent();
                    positionTooltip();
                    syncPreviewExternalHighlight();
                }
                if (lastPreviewPointer) {
                    updatePreviewHover({ ...lastPreviewPointer, shiftKey: e.shiftKey });
                }
            }
            if (e.type === 'keydown' && e.key === 'Escape') {
                if (isBaseMenuOpen) {
                    setBaseMenuOpen(false);
                    return;
                }
                const subModals = document.querySelectorAll('[data-tp-submodal="true"]');
                if (subModals.length > 0) {
                    const topModal = subModals[subModals.length - 1];
                    if (typeof topModal._tpClose === 'function') topModal._tpClose('escape');
                    else topModal.remove();
                } else if (StampMode.isFlightActive) {
                    StampMode.skipFlights();
                } else if (StampMode.isActive) {
                    StampMode.exit();
                } else if (RecolorBar.isEditing) {
                    RecolorBar.cancel();
                } else if (RecolorBar.isArmed) {
                    RecolorBar.setToolMode(false);
                } else if (isInspectMode) {
                    setInspectMode(false);
                } else {
                    triggerPowerOff();
                }
                return;
            }
            if (e.type === 'keydown') {
                const tag = document.activeElement?.tagName;
                const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
                const hasSub = Boolean(document.querySelector('[data-tp-submodal="true"]'));

                if ((e.ctrlKey || e.metaKey) && !inInput && !RecolorBar.isEditing && !hasSub) {
                    const key = e.key.toLowerCase();
                    if (key === 'z' && !e.shiftKey) {
                        e.preventDefault();
                        HistoryManager.undo(() => syncAllUI(false));
                    } else if ((key === 'y' && !e.metaKey) || (key === 'z' && e.shiftKey)) {
                        e.preventDefault();
                        HistoryManager.redo(() => syncAllUI(false));
                    }
                    return;
                }

                if (!e.ctrlKey && !e.metaKey && !e.altKey && !inInput && !hasSub) {
                    const key = e.key.toLowerCase();
                    if (key === 'r') {
                        e.preventDefault();
                        recolorToolBtn.click();
                    } else if (key === 'c') {
                        e.preventDefault();
                        if (e.shiftKey && !StampMode.isActive && StampMode.lastSource) {
                            if (RecolorBar.isToolMode) RecolorBar.close();
                            StampMode.enter(StampMode.lastSource);
                        } else {
                            stampToolBtn.click();
                        }
                    } else if (key === 'i') {
                        e.preventDefault();
                        inspectToolBtn.click();
                    }
                }
            }
        };
        window.addEventListener('keydown', onKeyChange);
        window.addEventListener('keyup', onKeyChange);

        let cachedMainRect = null;
        let rectTransitionUntil = 0;
        const invalidateCanvasRects = (durationMs = 320) => {
            cachedMainRect = null;
            cachedPreviewRect = null;
            if (durationMs > 0) rectTransitionUntil = Math.max(rectTransitionUntil, performance.now() + durationMs);
        };
        const getMainRect = () => {
            if (performance.now() < rectTransitionUntil) return mainCanvas.getBoundingClientRect();
            return cachedMainRect || (cachedMainRect = mainCanvas.getBoundingClientRect());
        };
        mainCanvas.addEventListener('pointerenter', () => { cachedMainRect = mainCanvas.getBoundingClientRect(); });

        mainCanvas.addEventListener('mousemove', e => {
            State.isShiftHeld = e.shiftKey && !isShiftWheelZooming;
            if (RecolorBar.isArmed && recolorArmPrompt.style.display !== 'none') {
                const pr = recolorArmPrompt.getBoundingClientRect();
                const nearPrompt = e.clientX >= pr.left - 28 && e.clientX <= pr.right + 28
                && e.clientY >= pr.top - 28 && e.clientY <= pr.bottom + 28;
                recolorArmPrompt.style.opacity = nearPrompt ? '0.1' : '1';
            }

            const rect = getMainRect();
            const scaleX = mainCanvas.width / rect.width;
            const scaleY = mainCanvas.height / rect.height;
            const col = Math.floor(((e.clientX - rect.left) * scaleX) / Config.TILE_SIZE);
            const row = Math.floor(((e.clientY - rect.top) * scaleY) / Config.TILE_SIZE);

            const changed = !State.hoveredCell || State.hoveredCell.at(0) !== col || State.hoveredCell.at(1) !== row;
            State.hoveredCell = (col >= 0 && col < Config.COLS && row >= 0 && row < Config.ROWS) ? Array.of(col, row) : null;

            if (changed) {
                redrawMainCanvas();
                updateTooltipContent();
                syncPreviewExternalHighlight();
            }
            if (State.hoveredCell) positionTooltip(e);
        });

        mainCanvas.addEventListener('mouseleave', () => {
            recolorArmPrompt.style.opacity = '1';
            State.hoveredCell = null;
            if (RecolorBar.isEditing) {
                refreshPinnedRecolorInspect();
            } else {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
            }
            redrawMainCanvas();
            syncPreviewExternalHighlight();
        });

        const handleMainAreaInspectWheel = async e => {
            const isLoupeShown = isInspectMode || RecolorBar.isEditing || tooltip.style.display !== 'none';
            if (!isLoupeShown || (!State.hoveredCell && !State.hoveredAnimInfo && !RecolorBar.isEditing && tooltip.style.display === 'none')) return;
            e.preventDefault();
            e.stopPropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            const step = e.shiftKey ? 2.0 : 0.5;
            if (e.shiftKey) bumpShiftWheelLock();
            const nextZoom = Math.max(1.5, Math.min(12.0, Math.round((inspectZoom + dir * step) * 2) / 2));
            if (nextZoom === inspectZoom) return;
            inspectZoom = nextZoom;

            if (State.hoveredCell) {
                updateTooltipContent();
                positionTooltip(e);
            } else if (State.hoveredAnimInfo) {
                await updateAnimTooltipContent();
                positionTooltip(e);
            } else if (RecolorBar.isEditing) {
                refreshPinnedRecolorInspect();
            } else {
                const hoveredStatic = document.querySelector('.tp-static-extra-box:hover');
                if (hoveredStatic) {
                    hoveredStatic.dispatchEvent(new MouseEvent('mouseenter', {
                        bubbles: false,
                        clientX: e.clientX,
                        clientY: e.clientY,
                        shiftKey: e.shiftKey && !isShiftWheelZooming
                    }));
                }
            }
        };
        mainCanvas.addEventListener('wheel', handleMainAreaInspectWheel, { passive: false });
        animBar.addEventListener('wheel', handleMainAreaInspectWheel, { passive: false });
        staticExtrasBar.addEventListener('wheel', handleMainAreaInspectWheel, { passive: false });

        let isCloneDragging = false;
        let cloneDragDirty = false;
        let suppressNextMainClick = false;
        const clonedStrokeKeys = new Set();

        const triggerAltClone = async (target, coords) => {
            if (!StampMode.lastSource) {
                Dialogs.openBasePackPickerSubwindow(selectBasePack, { initialStampMode: true, onEnterStampMode: StampMode.enter });
                return;
            }
            await StampMode.stampTarget(target, coords, false, StampMode.lastSource);
        };

        const activeSwipePromises = new Set();
        const applyCloneAtPointer = e => {
            const activeSrc = StampMode.effectiveSource;
            if (!activeSrc) return Promise.resolve();
            State.isShiftHeld = e.shiftKey;
            const rect = getMainRect();
            const scaleX = mainCanvas.width / rect.width;
            const scaleY = mainCanvas.height / rect.height;
            const col = Math.floor(((e.clientX - rect.left) * scaleX) / Config.TILE_SIZE);
            const row = Math.floor(((e.clientY - rect.top) * scaleY) / Config.TILE_SIZE);
            State.hoveredCell = (col >= 0 && col < Config.COLS && row >= 0 && row < Config.ROWS) ? Array.of(col, row) : null;

            const active = getActiveSelection();
            if (!active) return Promise.resolve();
            const unseenCells = active.cells.filter(([x, y]) => !clonedStrokeKeys.has(x + ',' + y));
            if (!unseenCells.length) return Promise.resolve();

            unseenCells.forEach(([x, y]) => clonedStrokeKeys.add(x + ',' + y));
            const subTarget = { kind: 'cells', title: active.title, cells: unseenCells };
            if (StampMode.isTargetAlreadyMatching(subTarget, activeSrc)) return Promise.resolve();

            cloneDragDirty = true;
            StampMode.pulsePress();
            redrawMainCanvas();

            const isSubsequentSwipe = clonedStrokeKeys.size > unseenCells.length;
            const coords = { x: e.clientX, y: e.clientY };
            const p = StampMode.stampTarget(subTarget, coords, true, activeSrc, isSubsequentSwipe);
            activeSwipePromises.add(p);
            p.finally(() => activeSwipePromises.delete(p));
            return p;
        };

        mainCanvas.addEventListener('pointerdown', async e => {
            if (e.button !== 0 || (!StampMode.isActive && !e.altKey)) return;
            if (e.altKey && !StampMode.isActive && !StampMode.lastSource) {
                e.preventDefault();
                suppressNextMainClick = true;
                Dialogs.openBasePackPickerSubwindow(selectBasePack, { initialStampMode: true, onEnterStampMode: StampMode.enter });
                return;
            }
            e.preventDefault();
            cachedMainRect = mainCanvas.getBoundingClientRect();
            isCloneDragging = true;
            cloneDragDirty = false;
            suppressNextMainClick = true;
            clonedStrokeKeys.clear();
            mainCanvas.setPointerCapture(e.pointerId);
            await applyCloneAtPointer(e);
        });

        mainCanvas.addEventListener('pointermove', e => {
            if (!isCloneDragging) return;
            applyCloneAtPointer(e);
        });

        const endCloneDrag = async e => {
            if (!isCloneDragging) return;
            if (e?.pointerId !== undefined && mainCanvas.hasPointerCapture?.(e.pointerId)) {
                mainCanvas.releasePointerCapture(e.pointerId);
            }
            isCloneDragging = false;
            clonedStrokeKeys.clear();
            if (activeSwipePromises.size > 0) {
                await Promise.all(Array.from(activeSwipePromises));
            }
            if (cloneDragDirty) {
                cloneDragDirty = false;
                await syncAllUI(true);
            }
        };
        mainCanvas.addEventListener('pointerup', endCloneDrag);
        mainCanvas.addEventListener('pointercancel', endCloneDrag);
        mainCanvas.addEventListener('lostpointercapture', endCloneDrag);

        mainCanvas.addEventListener('click', e => {
            if (suppressNextMainClick) {
                suppressNextMainClick = false;
                return;
            }
            State.isShiftHeld = e.shiftKey;
            const active = getActiveSelection();
            if (!active) return;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            MapPreview.setExternalHighlight(null);
            if (StampMode.isActive) {
                StampMode.stampTarget({ kind: 'cells', title: active.title, cells: active.cells }, { x: e.clientX, y: e.clientY });
                return;
            }
            if (e.altKey) {
                triggerAltClone({ kind: 'cells', title: active.title, cells: active.cells }, { x: e.clientX, y: e.clientY });
                return;
            }
            if (RecolorBar.isToolMode) {
                RecolorBar.openForTarget({ kind: 'cells', id: active.id, title: active.title, cells: active.cells }, { x: e.clientX, y: e.clientY });
                return;
            }
            Dialogs.openCellsPickerSubwindow(
                active.id,
                active.title,
                active.cells,
                () => syncAllUI(true),
                () => RecolorBar.openForTarget({ kind: 'cells', id: active.id, title: active.title, cells: active.cells })
            );
        });

        mainCanvas.addEventListener('contextmenu', e => {
            e.preventDefault();
            State.isShiftHeld = e.shiftKey;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            MapPreview.setExternalHighlight(null);

            if (StampMode.isActive) {
                StampMode.exit();
                return;
            }
            if (RecolorBar.isArmed) {
                RecolorBar.setToolMode(false);
                return;
            }

            const active = getActiveSelection();
            if (!active) return;
            RecolorBar.openForTarget({ kind: 'cells', id: active.id, title: active.title, cells: active.cells }, { x: e.clientX, y: e.clientY });
        });

        function cleanupModal() {
            if (guardAutoCloseTimer) clearTimeout(guardAutoCloseTimer);
            MapPreview.stopLoop();
            MapPreview.clearCache();
            MapPreview.setHoveredTile(null);
            MapPreview.setExternalHighlight(null);
            State.hoveredCell = null;
            State.hoveredAnimInfo = null;
            State.previewHoveredTarget = null;
            window.removeEventListener('keydown', onKeyChange);
            window.removeEventListener('keyup', onKeyChange);
            window.removeEventListener('resize', onWinResize);
            document.removeEventListener('click', onDocClickCloseBase);
            window.removeEventListener('blur', onWinBlurCloseBase);
            Storage.setOnQuotaExceeded(null);
            RecolorBar.destroy();
            tooltip.remove();
            conduitResizeObs.disconnect();
            document.getElementById('tp-stamp-wire-svg')?.remove();
            backdrop.remove();
            document.body.style.overflow = prevBodyOverflow;
            document.getElementById('tp-rpg-preset-quick-select')?.dispatchEvent(new Event('focus'));
        }

        let pointerDownInsideModal = false;
        backdrop.addEventListener('mousedown', e => e.stopPropagation());
        backdrop.addEventListener('mousemove', e => e.stopPropagation());
        backdrop.addEventListener('pointermove', e => e.stopPropagation());
        backdrop.addEventListener('pointerdown', e => {
            pointerDownInsideModal = (e.target !== backdrop);
            if (e.button === 0 && StampMode.isActive && e.target.closest('#tp-mixer-backdrop') && !e.target.closest('button, input, select')) {
                StampMode.pulsePress();
            }
        });
        backdrop.addEventListener('click', e => {
            if (!pointerDownInsideModal && e.target === backdrop) {
                if (StampMode.isActive) {
                    StampMode.exit();
                    pointerDownInsideModal = false;
                    return;
                }
                if (RecolorBar.isArmed) {
                    RecolorBar.setToolMode(false);
                    pointerDownInsideModal = false;
                    return;
                }
                triggerPowerOff();
            }
            pointerDownInsideModal = false;
        });
        let suppressNextContextMenu = false;
        backdrop.addEventListener('pointerdown', e => {
            if (e.button !== 2 || !e.shiftKey) return;
            suppressNextContextMenu = true;
            setTimeout(() => { suppressNextContextMenu = false; }, 400);

            if (StampMode.isActive) {
                e.preventDefault();
                e.stopPropagation();
                StampMode.exit();
                return;
            }
            if (RecolorBar.isArmed) {
                e.preventDefault();
                e.stopPropagation();
                RecolorBar.setToolMode(false);
                return;
            }

            if (e.target === mainCanvas || canvasWrap.contains(e.target)) {
                e.preventDefault();
                e.stopPropagation();
                State.isShiftHeld = true;
                const active = getActiveSelection();
                if (!active) return;
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                MapPreview.setExternalHighlight(null);
                RecolorBar.openForTarget({ kind: 'cells', id: active.id, title: active.title, cells: active.cells }, { x: e.clientX, y: e.clientY });
                return;
            }

            const animBox = e.target.closest('.tp-anim-group-box');
            if (animBox) {
                e.preventDefault();
                e.stopPropagation();
                State.isShiftHeld = true;
                const group = Config.ANIMATED_GROUPS.find(g => g.id === animBox.dataset.groupId);
                if (!group) return;
                const hoveredCard = e.target.closest('.tp-anim-item-box');
                const targetItem = hoveredCard
                ? (group.items.find(it => it.file === hoveredCard.dataset.file) || group.items[0])
                : group.items[0];
                const rawScope = e.target.closest('.tp-mixer-anim-inactive')
                ? 'cooldown'
                : (e.target.closest('.tp-mixer-anim-active') ? 'active' : undefined);
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                RecolorBar.openForTarget({ kind: 'extra', title: targetItem.label, items: [targetItem], initialScope: rawScope }, { x: e.clientX, y: e.clientY });
                return;
            }

            const staticBox = e.target.closest('.tp-static-extra-box');
            if (staticBox) {
                e.preventDefault();
                e.stopPropagation();
                State.isShiftHeld = true;
                const item = Config.STATIC_EXTRAS.find(it => it.file === staticBox.dataset.file);
                if (!item) return;
                let subScope = null;
                if (item.file === 'splats.png') {
                    const well = staticBox.querySelector('.tp-specimen-well');
                    const r = (well || staticBox).getBoundingClientRect();
                    subScope = (e.clientY - r.top) < (r.height * 0.5) ? 'active' : 'cooldown';
                }
                const scopeTitle = subScope === 'active' ? 'Red Splats' : (subScope === 'cooldown' ? 'Blue Splats' : item.label);
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                MapPreview.setExternalHighlight(null);
                RecolorBar.openForTarget({ kind: 'extra', title: scopeTitle, items: [item], initialScope: subScope || undefined }, { x: e.clientX, y: e.clientY });
                return;
            }

            if (e.target === MapPreview.canvas) {
                e.preventDefault();
                e.stopPropagation();
                State.isShiftHeld = true;
                const rect = MapPreview.canvas.getBoundingClientRect();
                const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
                const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
                const hit = MapPreview.getHitTarget(px, py, true);
                if (!hit) return;
                State.previewHoveredTarget = null;
                MapPreview.setHoveredTile(null);
                redrawMainCanvas();
                refreshAnimHighlights();
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                if (hit.kind === 'cells') {
                    RecolorBar.openForTarget({ kind: 'cells', id: hit.id, title: hit.title, cells: hit.cells }, { x: e.clientX, y: e.clientY });
                } else if (hit.kind === 'extra') {
                    RecolorBar.openForTarget({ kind: 'extra', title: hit.title, items: hit.items, initialScope: hit.initialScope }, { x: e.clientX, y: e.clientY });
                }
            }
        }, true);

        backdrop.addEventListener('contextmenu', e => {
            if (suppressNextContextMenu) {
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            if (StampMode.isActive) {
                e.preventDefault();
                e.stopPropagation();
                StampMode.exit();
                return;
            }
            if (RecolorBar.isArmed) {
                e.preventDefault();
                e.stopPropagation();
                RecolorBar.setToolMode(false);
                return;
            }
            if (e.target === backdrop) {
                e.preventDefault();
                e.stopPropagation();
                if (RecolorBar.isEditing) {
                    RecolorBar.cancel();
                } else {
                    triggerPowerOff();
                }
                return;
            }
            if (!e.target.closest('input, textarea')) {
                e.preventDefault();
            }
        }, true);        backdrop.addEventListener('dragover', e => e.preventDefault());
        backdrop.addEventListener('drop', e => e.preventDefault());

        const RecolorBar = (() => {
            let isToolMode = false;
            let activeTarget = null;
            let barBorderTimer = null;
            let toastTimer = null;
            let scopePulseActive = false;
            let scopePulseTimer = null;
            const triggerScopePulse = () => {
                scopePulseActive = true;
                if (scopePulseTimer) clearTimeout(scopePulseTimer);
                redrawMainCanvas();
                refreshAnimHighlights();
                scopePulseTimer = setTimeout(() => {
                    scopePulseActive = false;
                    redrawMainCanvas();
                    refreshAnimHighlights();
                }, 700);
            };
            let previewRafPending = false;

            let initialParams = null;
            let savedMetaSnapshot = null;
            let editPulseRaf = null;

            const DEFAULT_OVERLAY_COLORS = { grid: '#8c96a8', cross: '#8c96a8', diag: '#8c96a8', deg30: '#4ea8de', dots: '#8c96a8' };
            const DEFAULT_OVERLAY_ALPHAS = { grid: 38, cross: 38, diag: 38, deg30: 38, dots: 38 };
            const DEFAULT_OVERLAY_WIDTHS = { grid: 1, cross: 1, diag: 1, deg30: 1, dots: 1 };
            const DEFAULT_OVERLAY_DASHES = { grid: 0, cross: 0, diag: 0, deg30: 0, dots: 0 };
            const DEFAULT_PARAMS = {
                hue: 0, sat: 100, bright: 100, contrast: 100,
                tintEnabled: false, tintColor: '#00e5ff', tintStrength: 0,
                circleMask: false, circleRadius: 19,
                overlayMode: 'none', overlayOutline: false, overlayColor: '#8c96a8',
                overlayColors: { ...DEFAULT_OVERLAY_COLORS },
                overlayAlphas: { ...DEFAULT_OVERLAY_ALPHAS },
                overlayWidths: { ...DEFAULT_OVERLAY_WIDTHS },
                overlayDashes: { ...DEFAULT_OVERLAY_DASHES },
                overlayAlpha: 38, overlayThickness: 1
            };
            const state = {
                ...DEFAULT_PARAMS,
                overlayColors: { ...DEFAULT_OVERLAY_COLORS },
                overlayAlphas: { ...DEFAULT_OVERLAY_ALPHAS },
                overlayWidths: { ...DEFAULT_OVERLAY_WIDTHS },
                overlayDashes: { ...DEFAULT_OVERLAY_DASHES },
                frameScope: 'all'
            };
            const isDefaultParams = (p = state) =>
            p.hue === 0 && p.sat === 100 && p.bright === 100 && p.contrast === 100 && !p.tintEnabled && !p.circleMask && CanvasEngine.parseOverlayMask(p.overlayMode) === 0;
            const areParamsEqual = (a, b) => Boolean(a && b)
            && a.hue === b.hue
            && a.sat === b.sat
            && a.bright === b.bright
            && a.contrast === b.contrast
            && Boolean(a.tintEnabled) === Boolean(b.tintEnabled)
            && (!a.tintEnabled || (a.tintColor === b.tintColor && a.tintStrength === b.tintStrength))
            && Boolean(a.circleMask) === Boolean(b.circleMask)
            && (!a.circleMask || a.circleRadius === b.circleRadius)
            && CanvasEngine.parseOverlayMask(a.overlayMode) === CanvasEngine.parseOverlayMask(b.overlayMode)
            && (CanvasEngine.parseOverlayMask(a.overlayMode) === 0 || (
                Boolean(a.overlayOutline) === Boolean(b.overlayOutline)
                && JSON.stringify(a.overlayColors || {}) === JSON.stringify(b.overlayColors || {})
                && JSON.stringify(a.overlayAlphas || {}) === JSON.stringify(b.overlayAlphas || {})
                && JSON.stringify(a.overlayWidths || {}) === JSON.stringify(b.overlayWidths || {})
                && JSON.stringify(a.overlayDashes || {}) === JSON.stringify(b.overlayDashes || {})
                && a.overlayAlpha === b.overlayAlpha
                && a.overlayThickness === b.overlayThickness
            ));
            const extractColorParams = (p = state) => ({
                hue: p.hue, sat: p.sat, bright: p.bright, contrast: p.contrast,
                tintEnabled: p.tintEnabled, tintColor: p.tintColor, tintStrength: p.tintStrength,
                circleMask: p.circleMask, circleRadius: p.circleRadius,
                overlayMode: p.overlayMode, overlayOutline: p.overlayOutline, overlayColor: p.overlayColor,
                overlayColors: { ...DEFAULT_OVERLAY_COLORS, ...(p.overlayColors || {}) },
                overlayAlphas: { ...DEFAULT_OVERLAY_ALPHAS, ...(p.overlayAlphas || {}) },
                overlayWidths: { ...DEFAULT_OVERLAY_WIDTHS, ...(p.overlayWidths || {}) },
                overlayDashes: { ...DEFAULT_OVERLAY_DASHES, ...(p.overlayDashes || {}) },
                overlayAlpha: p.overlayAlpha, overlayThickness: p.overlayThickness
            });
            const toFilterOpts = p => ({
                hue: p.hue, sat: p.sat, bright: p.bright, contrast: p.contrast,
                tintColor: p.tintColor, tintAlpha: p.tintEnabled ? (p.tintStrength / 100) : 0
            });

            const targetBadge = el('span', { text: 'No target selected' }, {
                fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                fontSize: '11.5px',
                fontWeight: '700',
                letterSpacing: '0.45px',
                lineHeight: '1.2',
                color: '#ffe866',
                textShadow: '0 0 6px rgba(255, 232, 102, 0.45)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                minWidth: '0'
            });

            const targetHeaderCluster = el('div', {}, {
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flex: '1',
                minWidth: '0'
            }, [
                el('span', { text: 'RECOLORING' }, {
                    fontFamily: "'Arial Narrow', 'Bahnschrift', 'Helvetica Neue', sans-serif",
                    fontSize: '11.5px',
                    fontWeight: '800',
                    letterSpacing: '1.1px',
                    color: '#9ad8e6',
                    textShadow: '0 -1px 0 rgba(0, 0, 0, 0.96), 0 1px 0 rgba(140, 246, 255, 0.24)',
                    userSelect: 'none',
                    flexShrink: '0'
                }),
                el('div', {}, {
                    display: 'flex',
                    alignItems: 'center',
                    flex: '1',
                    backgroundColor: '#0d1117',
                    borderTop: '1px solid #06080b',
                    borderLeft: '1px solid #06080b',
                    borderRight: '1px solid #3f5c6b',
                    borderBottom: '1px solid #3f5c6b',
                    borderRadius: '4px',
                    padding: '3.5px 10px',
                    boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.94), 0 1px 0 rgba(255, 255, 255, 0.1)',
                    minWidth: '0'
                }, [targetBadge])
            ]);

            const saveToast = el('span', {}, {
                display: 'none', fontSize: '11px', fontWeight: '600', color: '#8ce68c', backgroundColor: '#1c3320',
                border: '1px solid #3c6e44', borderRadius: '4px', padding: '1px 7px', opacity: '0',
                transition: 'opacity 0.2s ease', pointerEvents: 'none', whiteSpace: 'nowrap', flexShrink: '0'
            });
            const mixedEditBadge = el('button', {
                type: 'button',
                text: '⚠ Mixed edits',
                title: 'Click to choose which existing individual edits to keep untouched'
            }, {
                display: 'none',
                fontSize: '10.5px',
                fontWeight: '600',
                color: '#ff8a8a',
                backgroundColor: '#3a1818',
                border: '1px solid #b83232',
                borderRadius: '4px',
                padding: '2px 7px',
                whiteSpace: 'nowrap',
                flexShrink: '0',
                cursor: 'pointer',
                position: 'relative'
            });

            const mixedPopover = el('div', {}, {
                display: 'none',
                position: 'fixed',
                backgroundColor: '#1b1d23',
                border: '1px solid #b83232',
                borderRadius: '6px',
                padding: '8px 10px',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.85)',
                zIndex: '10006',
                flexDirection: 'column',
                gap: '6px',
                minWidth: '215px',
                maxWidth: '290px'
            });
            document.body.appendChild(mixedPopover);

            const closeMixedPopover = () => { mixedPopover.style.display = 'none'; };
            const onDocClickCloseMixed = e => {
                if (mixedPopover.style.display !== 'none' && !mixedPopover.contains(e.target) && !mixedEditBadge.contains(e.target)) {
                    closeMixedPopover();
                }
            };
            document.addEventListener('click', onDocClickCloseMixed);

            const syncMixedBadgeText = () => {
                if (!activeTarget) return;
                const allKeys = activeTarget.mixedEntries?.flatMap(en => en.keys) || [];
                const totalCount = allKeys.length;
                const keptCount = activeTarget.excludedKeys?.size || 0;
                const allKept = totalCount > 0 && keptCount >= totalCount;

                mixedEditBadge.textContent = keptCount > 0
                    ? `🛡 Keeping ${keptCount} edit${keptCount === 1 ? '' : 's'} ▾`
                    : '⚠ Mixed edits ▾';

                let fg = '#ff8a8a', bg = '#3a1818', border = '#b83232'; // Red: none protected
                if (allKept) {
                    fg = '#8ce68c'; bg = '#1c3320'; border = '#4c8c44'; // Green: all protected
                } else if (keptCount > 0) {
                    fg = '#ffd166'; bg = '#362b16'; border = '#8a6d28'; // Amber: partial protected
                }

                mixedEditBadge.style.color = fg;
                mixedEditBadge.style.backgroundColor = bg;
                mixedEditBadge.style.borderColor = border;
                mixedPopover.style.borderColor = border;
            };

            mixedEditBadge.addEventListener('click', e => {
                e.stopPropagation();
                if (!activeTarget || !activeTarget.mixedEntries?.length) return;
                if (mixedPopover.style.display !== 'none') {
                    closeMixedPopover();
                    return;
                }
                mixedPopover.innerHTML = '';
                mixedPopover.appendChild(el('div', { text: 'Protect existing individual edits:' }, {
                    fontSize: '11px', fontWeight: '700', color: '#ffd166', borderBottom: '1px solid #333', paddingBottom: '4px'
                }));

                activeTarget.mixedEntries.forEach(entry => {
                    const isKept = entry.keys.every(k => activeTarget.excludedKeys.has(k));
                    const cb = el('input', { type: 'checkbox', checked: isKept }, { accentColor: '#5cb85c', cursor: 'pointer', margin: '0' });
                    cb.addEventListener('change', async () => {
                        if (cb.checked) entry.keys.forEach(k => activeTarget.excludedKeys.add(k));
                        else entry.keys.forEach(k => activeTarget.excludedKeys.delete(k));
                        syncMixedBadgeText();
                        await renderLivePreview();
                        redrawMainCanvas();
                        refreshAnimHighlights();
                    });
                    mixedPopover.appendChild(el('label', {}, {
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                        fontSize: '11px', color: '#ddd', cursor: 'pointer'
                    }, [
                        el('span', {}, { display: 'inline-flex', alignItems: 'center', gap: '6px' }, [
                            cb,
                            el('span', { text: `Keep ${entry.label}` })
                        ]),
                        el('span', { className: 'tp-badge-mod', text: 'Modified' })
                    ]));
                });

                const r = mixedEditBadge.getBoundingClientRect();
                mixedPopover.style.left = `${Math.max(8, Math.min(window.innerWidth - 240, r.left))}px`;
                mixedPopover.style.top = `${r.bottom + 5}px`;
                mixedPopover.style.display = 'flex';
            });

            const revertOpenBtn = el('button', {
                className: 'tp-btn',
                text: '↺ Revert',
                title: 'Revert sliders back to how this item looked when you opened Recolor',
                disabled: true
            }, { padding: '2px 7px', fontSize: '11px', whiteSpace: 'nowrap' });
            const resetSlidersBtn = el('button', {
                className: 'tp-btn',
                text: 'Zero',
                title: 'Reset all sliders & masks back to neutral defaults (0° / 100%)'
            }, { padding: '2px 8px', fontSize: '11px' });
            const applyBtn = el('button', { className: 'tp-btn tp-btn-primary', text: 'Done' }, {
                padding: '3px 11px', fontSize: '11px', fontWeight: '700', whiteSpace: 'nowrap',
                border: '1px solid #6ba4f8', boxShadow: '0 1px 4px rgba(0, 0, 0, 0.45)'
            });
            const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' }, { padding: '2px 8px', fontSize: '11px' });

            const barInner = el('div', {}, {
                minHeight: '0',
                overflow: 'visible',
                padding: '2px 0px 3px 0px',
                position: 'relative',
                zIndex: '2'
            });

            const barCastShadow = el('div', {}, {
                position: 'absolute',
                left: '0',
                right: '0',
                bottom: '-15px',
                height: '15px',
                // Pure neutral black shadow with 11 o'clock left-to-right directional falloff (zero teal tint)
                background: 'linear-gradient(90deg, rgba(0, 0, 0, 0.52) 0%, rgba(0, 0, 0, 0.84) 45%, rgba(0, 0, 0, 0.98) 100%)',
                maskImage: 'linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.55) 42%, transparent 100%)',
                webkitMaskImage: 'linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.55) 42%, transparent 100%)',
                opacity: '0',
                pointerEvents: 'none',
                zIndex: '-1'
            });

            const bar = el('div', { className: 'tp-metal-grain' }, {
                position: 'relative',
                display: 'flex', flexDirection: 'column', gap: '7px',
                backgroundColor: '#233d4a',
                backgroundImage: 'linear-gradient(170deg, #325769 0%, #223c49 54%, #162831 100%)',
                borderTop: '1.5px solid #80f6ff',
                borderLeft: '1.5px solid #4adcf0',
                borderRight: '1.5px solid #134a54',
                borderBottom: '3px solid #0e1015',
                borderRadius: '4px',
                padding: '9px 14px 8px 14px',
                width: '100%',
                boxSizing: 'border-box',
                boxShadow: [
                    'inset 0 1px 0 rgba(255, 255, 255, 0.34)',
                    'inset 1px 0 0 rgba(255, 255, 255, 0.18)',
                    'inset 0 -1px 0 rgba(0, 229, 255, 0.18)'
                ].join(', '),
                transformOrigin: 'center center',
                transform: 'scale(0.985, 0.94)',
                filter: 'brightness(0.45)',
                opacity: '1',
                zIndex: '10002'
            }, [barCastShadow]);
            bar.addEventListener('contextmenu', e => e.preventDefault());

            [
                { top: '4px', left: '4px' },
                { top: '4px', right: '4px' },
                { bottom: '4px', left: '4px' },
                { bottom: '4px', right: '4px' }
            ].forEach(pos => {
                bar.appendChild(el('span', {}, {
                    position: 'absolute',
                    ...pos,
                    width: '4px',
                    height: '4px',
                    borderRadius: '50%',
                    backgroundColor: '#181b22',
                    border: '1px solid #0c0e12',
                    boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 1px 0 rgba(255, 255, 255, 0.1)',
                    pointerEvents: 'none'
                }));
            });
            barInner.appendChild(bar);

            const bayInnerWrap = el('div', {}, {
                position: 'relative',
                padding: '0px 0px 15px 0px'
            }, [barInner]);

            const bayWrap = el('div', {}, {
                position: 'relative',
                zIndex: '3',
                display: 'none',
                overflow: 'hidden',
                width: 'calc(100% + 24px)',
                marginLeft: '-12px',
                marginRight: '-12px',
                height: '0px',
                marginTop: '-10px',
                marginBottom: '0px',
                backgroundColor: 'transparent',
                boxSizing: 'border-box'
            }, [bayInnerWrap]);

            let bayAnims = [];
            const cancelBayAnims = () => {
                bayAnims.forEach(a => { try { a.cancel(); } catch (_) {} });
                bayAnims = [];
            };

            const animateBay = (opening, onComplete = null) => {
                cancelBayAnims();
                const DURATION = 480;
                const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

                if (opening) {
                    bayWrap.style.display = 'block';
                    bayWrap.style.overflow = 'hidden';
                    bayWrap.style.height = 'auto';
                    const targetH = bayInnerWrap.offsetHeight || 139;
                    const halfShift = Math.round((targetH - 15) / 2);

                    bayWrap.style.height = '0px';
                    bayWrap.style.marginTop = '-10px';
                    bayWrap.style.marginBottom = '0px';
                    barInner.style.transform = `translateY(-${halfShift}px)`;
                    bar.style.transform = 'scale(0.985, 0.94)';
                    bar.style.filter = 'brightness(0.45)';
                    barCastShadow.style.opacity = '0';

                    const a1 = bayWrap.animate([
                        { height: '0px', marginBottom: '0px' },
                        { height: `${targetH}px`, marginBottom: '-20px' }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    const a2 = barInner.animate([
                        { transform: `translateY(-${halfShift}px)` },
                        { transform: 'translateY(0px)' }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    const a3 = bar.animate([
                        { transform: 'scale(0.985, 0.94)', filter: 'brightness(0.45)' },
                        { transform: 'scale(1, 1)', filter: 'brightness(1)' }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    const a4 = barCastShadow.animate([
                        { opacity: 0 },
                        { opacity: 1 }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    bayAnims = [a1, a2, a3, a4];
                    a1.onfinish = () => {
                        bayAnims = [];
                        bayWrap.style.height = `${targetH}px`;
                        bayWrap.style.marginBottom = '-20px';
                        bayWrap.style.overflow = 'visible';
                        barInner.style.transform = 'translateY(0px)';
                        bar.style.transform = 'scale(1, 1)';
                        bar.style.filter = 'brightness(1)';
                        barCastShadow.style.opacity = '1';
                        try { a1.cancel(); a2.cancel(); a3.cancel(); a4.cancel(); } catch (_) {}
                        if (onComplete) onComplete();
                    };
                } else {
                    const currentH = bayWrap.offsetHeight || bayInnerWrap.offsetHeight || 139;
                    const halfShift = Math.round((currentH - 15) / 2);
                    bayWrap.style.overflow = 'hidden';

                    const a1 = bayWrap.animate([
                        { height: `${currentH}px`, marginBottom: '-20px' },
                        { height: '0px', marginBottom: '0px' }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    const a2 = barInner.animate([
                        { transform: 'translateY(0px)' },
                        { transform: `translateY(-${halfShift}px)` }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    const a3 = bar.animate([
                        { transform: 'scale(1, 1)', filter: 'brightness(1)' },
                        { transform: 'scale(0.985, 0.94)', filter: 'brightness(0.45)' }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    const a4 = barCastShadow.animate([
                        { opacity: 1 },
                        { opacity: 0 }
                    ], { duration: DURATION, easing: EASING, fill: 'forwards' });

                    bayAnims = [a1, a2, a3, a4];
                    a1.onfinish = () => {
                        bayAnims = [];
                        bayWrap.style.display = 'none';
                        bayWrap.style.height = '0px';
                        bayWrap.style.marginBottom = '0px';
                        barInner.style.transform = `translateY(-${halfShift}px)`;
                        bar.style.transform = 'scale(0.985, 0.94)';
                        bar.style.filter = 'brightness(0.45)';
                        barCastShadow.style.opacity = '0';
                        try { a1.cancel(); a2.cancel(); a3.cancel(); a4.cancel(); } catch (_) {}
                        if (onComplete) onComplete();
                    };
                }
            };

            const onBeforeUnloadFlush = () => { if (draftSaveTimer) persistDraft(true); };
            window.addEventListener('beforeunload', onBeforeUnloadFlush);

            function flashSavedFeedback(savedName, pulsePayload = null) {
                if (pulsePayload) triggerTargetSavePulse(pulsePayload);
                saveToast.textContent = `✓ Saved ${savedName}`;
                saveToast.style.color = '#8ce68c';
                saveToast.style.backgroundColor = '#1c3320';
                saveToast.style.borderColor = '#3c6e44';
                saveToast.style.display = 'inline-block';
                requestAnimationFrame(() => { saveToast.style.opacity = '1'; });
                if (toastTimer) clearTimeout(toastTimer);
                toastTimer = setTimeout(() => {
                    saveToast.style.opacity = '0';
                    setTimeout(() => { saveToast.style.display = 'none'; }, 220);
                }, 1900);

                bar.style.transition = 'border-color 0.15s ease, box-shadow 0.15s ease';
                bar.style.borderColor = '#5cb85c';
                bar.style.boxShadow = '0 0 14px rgba(92, 184, 92, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.34)';
                if (barBorderTimer) clearTimeout(barBorderTimer);
                barBorderTimer = setTimeout(() => {
                    bar.style.borderColor = '';
                    bar.style.borderTop = '1.5px solid #80f6ff';
                    bar.style.borderLeft = '1.5px solid #4adcf0';
                    bar.style.borderRight = '1.5px solid #134a54';
                    bar.style.borderBottom = '3px solid #0e1015';
                    bar.style.boxShadow = [
                        'inset 0 1px 0 rgba(255, 255, 255, 0.34)',
                        'inset 1px 0 0 rgba(255, 255, 255, 0.18)',
                        'inset 0 -1px 0 rgba(0, 229, 255, 0.18)'
                    ].join(', ');
                }, 700);
            }

            function flashInfoToast(msg) {
                saveToast.textContent = msg;
                saveToast.style.color = '#8ecae6';
                saveToast.style.backgroundColor = '#182633';
                saveToast.style.borderColor = '#3a7bd5';
                saveToast.style.display = 'inline-block';
                requestAnimationFrame(() => { saveToast.style.opacity = '1'; });
                if (toastTimer) clearTimeout(toastTimer);
                toastTimer = setTimeout(() => {
                    saveToast.style.opacity = '0';
                    setTimeout(() => { saveToast.style.display = 'none'; }, 220);
                }, 2200);
            }

            const makeKnob = (label, min, max, step, unit, defaultVal, getter, setter, { isHue = false } = {}) => {
                const valToDeg = v => -135 + ((v - min) / (max - min)) * 270;
                const defDeg = valToDeg(defaultVal);

                const valSpan = el('span', { text: getter() + unit }, {
                    fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                    fontSize: '10px', fontWeight: '700', color: '#a8dadc',
                    backgroundColor: '#0e1117', border: '1px solid #262b36', borderRadius: '3px',
                    padding: '1px 5px', minWidth: '40px', textAlign: 'center',
                    boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.9)'
                });

                const arcRing = el('div', {}, {
                    position: 'absolute', inset: '0', borderRadius: '50%', pointerEvents: 'none',
                    webkitMaskImage: 'radial-gradient(transparent 11.5px, #000 12.5px)',
                    maskImage: 'radial-gradient(transparent 11.5px, #000 12.5px)'
                });

                const pointerPip = el('div', {}, {
                    position: 'absolute', top: '3px', left: '50%', width: '2px', height: '6px',
                    marginLeft: '-1px', borderRadius: '1px', backgroundColor: '#80f6ff',
                    boxShadow: '0 0 5px rgba(0, 229, 255, 0.95)', pointerEvents: 'none'
                });

                const knobCap = el('div', {}, {
                    position: 'relative', width: '22px', height: '22px', borderRadius: '50%',
                    backgroundColor: '#2c313d',
                    backgroundImage: 'linear-gradient(145deg, #4b5263 0%, #2d323e 48%, #1a1d24 100%)',
                    borderTop: '1px solid #9aa3ba', borderLeft: '1px solid #828ba3',
                    borderRight: '1px solid #12141a', borderBottom: '1px solid #0b0c10',
                    boxShadow: '2px 3px 5px rgba(0,0,0,0.92), inset 0 1px 1px rgba(255,255,255,0.32)',
                    transformOrigin: 'center center', pointerEvents: 'none'
                }, [pointerPip]);

                const knobWell = el('div', {
                    title: 'Drag up/down (Shift = fine) • Scroll to nudge (Shift = fine) • Double-click or right-click to reset ' + label
                }, {
                    position: 'relative', width: '32px', height: '32px', borderRadius: '50%',
                    backgroundColor: '#101218',
                    borderTop: '1px solid #08090c', borderLeft: '1px solid #08090c',
                    borderRight: '1px solid #484f61', borderBottom: '1px solid #484f61',
                    boxShadow: 'inset 0 2px 5px rgba(0, 0, 0, 0.96), 0 1px 0 rgba(255, 255, 255, 0.08)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'grab', touchAction: 'none', flexShrink: '0'
                }, [arcRing, knobCap]);

                const renderKnobVisual = () => {
                    const v = getter();
                    const deg = valToDeg(v);
                    const mod = v !== defaultVal;
                    valSpan.textContent = v + unit;
                    valSpan.style.color = mod ? '#ffe866' : '#9fb3c8';
                    valSpan.style.borderColor = mod ? '#6e5a24' : '#262b36';
                    knobCap.style.transform = 'rotate(' + deg.toFixed(1) + 'deg)';

                    if (isHue) {
                        arcRing.style.background = 'conic-gradient(from 225deg, #ff3b30 0deg, #ffd60a 45deg, #34c759 90deg, #00e5ff 135deg, #0a84ff 180deg, #bf5af2 225deg, #ff3b30 270deg, transparent 270deg 360deg)';
                        pointerPip.style.backgroundColor = mod ? '#ffe866' : '#80f6ff';
                        pointerPip.style.boxShadow = mod ? '0 0 6px rgba(255,232,102,0.95)' : '0 0 5px rgba(0,229,255,0.85)';
                    } else {
                        const sA = (Math.min(deg, defDeg) + 135).toFixed(1);
                        const eA = (Math.max(deg, defDeg) + 135).toFixed(1);
                        const col = mod ? '#00e5ff' : '#4a5568';
                        arcRing.style.background = 'conic-gradient(from 225deg, #1b202b 0deg ' + sA + 'deg, ' + col + ' ' + sA + 'deg ' + eA + 'deg, #1b202b ' + eA + 'deg 270deg, transparent 270deg 360deg)';
                        pointerPip.style.backgroundColor = mod ? '#80f6ff' : '#9aa3ba';
                        pointerPip.style.boxShadow = mod ? '0 0 6px rgba(0,229,255,0.95)' : 'none';
                    }
                };

                const applyVal = raw => {
                    const clamped = Math.max(min, Math.min(max, Math.round(raw / step) * step));
                    if (clamped === getter()) return;
                    setter(clamped);
                    renderKnobVisual();
                    scheduleLivePreview();
                };

                const resetThis = () => {
                    if (getter() === defaultVal) return;
                    setter(defaultVal);
                    renderKnobVisual();
                    scheduleLivePreview();
                };

                let drag = null;
                knobWell.addEventListener('pointerdown', e => {
                    if (e.button !== 0) return;
                    e.preventDefault(); e.stopPropagation();
                    drag = { x: e.clientX, y: e.clientY, accum: getter() };
                    knobWell.style.cursor = 'grabbing';
                    knobWell.setPointerCapture(e.pointerId);
                });
                knobWell.addEventListener('pointermove', e => {
                    if (!drag) return;
                    const dy = e.clientY - drag.y;
                    drag.y = e.clientY;
                    drag.accum = Math.max(min, Math.min(max, drag.accum - dy * ((max - min) / 280) * (e.shiftKey ? 0.5 : 1)));
                    applyVal(drag.accum);
                });
                const endDrag = e => {
                    if (!drag) return;
                    if (e?.pointerId !== undefined && knobWell.hasPointerCapture?.(e.pointerId)) knobWell.releasePointerCapture(e.pointerId);
                    drag = null; knobWell.style.cursor = 'grab';
                };
                knobWell.addEventListener('pointerup', endDrag);
                knobWell.addEventListener('pointercancel', endDrag);
                knobWell.addEventListener('wheel', e => {
                    e.preventDefault(); e.stopPropagation();
                    applyVal(getter() + (e.deltaY < 0 ? 1 : -1) * step * (e.shiftKey ? 1 : 5));
                }, { passive: false });
                knobWell.addEventListener('contextmenu', e => { e.preventDefault(); resetThis(); });
                knobWell.addEventListener('dblclick', e => { e.preventDefault(); resetThis(); });

                const infoCol = el('div', {}, {
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', flex: '1', minWidth: '0'
                }, [
                    el('span', { text: label.toUpperCase() }, {
                        fontFamily: "'Arial Narrow', 'Bahnschrift', sans-serif", fontSize: '10px', fontWeight: '800',
                        letterSpacing: '0.7px', color: '#cbd5e1', textShadow: '0 1px 1px rgba(0, 0, 0, 0.95)'
                    }),
                    valSpan
                ]);

                const wrap = el('div', {}, {
                    display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: '7px',
                    padding: '5px 8px', borderRadius: '5px',
                    backgroundColor: '#1a2029',
                    backgroundImage: 'linear-gradient(160deg, #222936 0%, #171c24 100%)',
                    borderTop: '1px solid #485b69', borderLeft: '1px solid #3b4b57',
                    borderRight: '1px solid #090b0f', borderBottom: '1.5px solid #07090c',
                    boxShadow: '1px 2px 5px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.12)'
                }, [knobWell, infoCol]);

                renderKnobVisual();
                return { wrap, sync: renderKnobVisual };
            };

            const hueCtl = makeKnob('Hue', -180, 180, 1, '°', 0, () => state.hue, v => { state.hue = v; }, { isHue: true });
            const satCtl = makeKnob('Sat', 0, 400, 1, '%', 100, () => state.sat, v => { state.sat = v; });
            const briCtl = makeKnob('Bright', 25, 300, 1, '%', 100, () => state.bright, v => { state.bright = v; });
            const conCtl = makeKnob('Contrast', 25, 300, 1, '%', 100, () => state.contrast, v => { state.contrast = v; });

            const makeFader = (minInit, max, step, unit, getter, setter, onReset) => {
                let minVal = minInit;
                const valSpan = el('span', { text: getter() + unit }, {
                    fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                    fontSize: '10px', fontWeight: '700', color: '#9fb3c8',
                    backgroundColor: '#0e1117', border: '1px solid #262b36', borderRadius: '3px',
                    padding: '1px 0', width: '46px', boxSizing: 'border-box', textAlign: 'center',
                    boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.9)', flexShrink: '0'
                });

                const fillBar = el('div', {}, {
                    position: 'absolute', top: '0', bottom: '0', left: '0', width: '0%',
                    borderRadius: '3px 0 0 3px',
                    background: 'linear-gradient(90deg, #0a6c7a 0%, #00e5ff 100%)',
                    boxShadow: '0 0 6px rgba(0, 229, 255, 0.45)',
                    pointerEvents: 'none'
                });

                const thumbCap = el('div', {}, {
                    position: 'absolute', top: '50%', left: '0%', width: '14px', height: '18px',
                    transform: 'translate(-50%, -50%)', borderRadius: '3px',
                    backgroundColor: '#363c4a',
                    backgroundImage: 'linear-gradient(165deg, #626b80 0%, #373d4c 52%, #20242e 100%)',
                    borderTop: '1px solid #b4bdd4', borderLeft: '1px solid #96a0b8',
                    borderRight: '1px solid #12141a', borderBottom: '1px solid #0b0c10',
                    boxShadow: '1px 2px 4px rgba(0,0,0,0.92), inset 0 1px 0 rgba(255,255,255,0.35)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'grab', pointerEvents: 'auto', zIndex: '2'
                }, [
                    el('div', {}, { width: '1.5px', height: '8px', backgroundColor: '#80f6ff', borderRadius: '1px', pointerEvents: 'none' })
                ]);

                const hitPad = el('div', {}, {
                    position: 'absolute',
                    inset: '-7px -9px',
                    cursor: 'ew-resize',
                    zIndex: '1'
                });

                const track = el('div', {
                    title: 'Click/drag fader • Scroll to nudge • Double-click or right-click to reset'
                }, {
                    position: 'relative', flex: '1', minWidth: '58px', height: '8px', borderRadius: '4px',
                    backgroundColor: '#0c0e13',
                    borderTop: '1px solid #06070a', borderLeft: '1px solid #06070a',
                    borderRight: '1px solid #454d5e', borderBottom: '1px solid #454d5e',
                    boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.95)',
                    cursor: 'ew-resize', touchAction: 'none', overflow: 'visible'
                }, [hitPad, fillBar, thumbCap]);

                const sync = (isActive = true) => {
                    const v = getter();
                    const pct = Math.max(0, Math.min(100, ((v - minVal) / Math.max(0.001, max - minVal)) * 100));
                    fillBar.style.width = pct.toFixed(1) + '%';
                    fillBar.style.opacity = isActive ? '1' : '0.3';
                    thumbCap.style.left = pct.toFixed(1) + '%';
                    valSpan.textContent = v + unit;
                    valSpan.style.color = isActive ? '#ffe866' : '#9fb3c8';
                    valSpan.style.borderColor = isActive ? '#6e5a24' : '#262b36';
                };

                const setFromClientX = clientX => {
                    const r = track.getBoundingClientRect();
                    if (!r.width) return;
                    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
                    const raw = minVal + ratio * (max - minVal);
                    const snapped = Math.max(minVal, Math.min(max, Math.round(raw / step) * step));
                    setter(snapped);
                };

                let dragging = false;
                let thumbGrabOffset = 0;
                track.addEventListener('pointerdown', e => {
                    if (e.button !== 0) return;
                    e.preventDefault(); e.stopPropagation();
                    dragging = true;
                    if (e.target === thumbCap || thumbCap.contains(e.target)) {
                        const tr = thumbCap.getBoundingClientRect();
                        thumbGrabOffset = (tr.left + tr.width * 0.5) - e.clientX;
                        thumbCap.style.cursor = 'grabbing';
                    } else {
                        thumbGrabOffset = 0;
                        setFromClientX(e.clientX);
                    }
                    track.setPointerCapture(e.pointerId);
                });
                track.addEventListener('pointermove', e => {
                    if (dragging) setFromClientX(e.clientX + thumbGrabOffset);
                });
                const endFader = e => {
                    if (!dragging) return;
                    if (e?.pointerId !== undefined && track.hasPointerCapture?.(e.pointerId)) track.releasePointerCapture(e.pointerId);
                    dragging = false;
                    thumbGrabOffset = 0;
                    thumbCap.style.cursor = 'grab';
                };
                track.addEventListener('pointerup', endFader);
                track.addEventListener('pointercancel', endFader);
                track.addEventListener('wheel', e => {
                    e.preventDefault(); e.stopPropagation();
                    const dir = e.deltaY < 0 ? 1 : -1;
                    const mult = step >= 1 ? (e.shiftKey ? 1 : 5) : 1;
                    const next = Math.max(minVal, Math.min(max, Math.round((getter() + dir * step * mult) / step) * step));
                    setter(next);
                }, { passive: false });
                if (onReset) {
                    track.addEventListener('contextmenu', onReset);
                    track.addEventListener('dblclick', onReset);
                    valSpan.addEventListener('contextmenu', onReset);
                    valSpan.addEventListener('dblclick', onReset);
                }

                return {
                    track, valSpan, sync,
                    get min() { return minVal; },
                    set min(v) { minVal = Number(v); sync(); }
                };
            };

            const syncHueTintState = () => {
                const tintActive = state.tintEnabled && state.tintStrength > 0;
                const dimOpacity = tintActive ? '0.45' : '1';
                hueCtl.wrap.style.opacity = dimOpacity;
                satCtl.wrap.style.opacity = dimOpacity;
                hueCtl.wrap.title = tintActive
                    ? 'Hue has reduced/no effect while Colorize / Tint is enabled'
                : 'Scroll to nudge (±1°, Shift ±5°) • Right-click or double-click to reset Hue';
                satCtl.wrap.title = tintActive
                    ? 'Saturation has reduced/no effect while Colorize / Tint is enabled'
                : 'Scroll to nudge (±1%, Shift ±5%) • Right-click or double-click to reset Sat';
            };

            const makeLedToggle = (label, tip, onToggle, onRightReset) => {
                const led = el('span', { className: 'tp-led-dot' });
                const lbl = el('span', { text: label }, { display: 'inline-block', transition: 'transform 0.08s ease' });
                const btn = el('button', { type: 'button', className: 'tp-btn', title: tip }, {
                    height: '24px', padding: '0 8px', fontSize: '11px', fontWeight: '700',
                    display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: '0', outline: 'none'
                }, [led, lbl]);
                btn.addEventListener('click', onToggle);
                btn.addEventListener('contextmenu', onRightReset);
                return {
                    btn,
                    sync(active) {
                        btn.classList.toggle('tp-btn-latched', active);
                        led.classList.toggle('is-cyan', active);
                        btn.style.borderColor = active ? '#00e5ff' : '';
                        btn.style.color = active ? '#80f6ff' : '#cbd5e1';
                        btn.style.backgroundColor = active ? '#132830' : '';
                        lbl.style.transform = active ? 'translate(1.5px, 1.5px)' : 'translate(0, 0)';
                    }
                };
            };

            const resetTintSection = e => {
                e.preventDefault();
                if (!state.tintEnabled && state.tintColor === DEFAULT_PARAMS.tintColor && state.tintStrength === 0) return;
                state.tintEnabled = false;
                state.tintColor = DEFAULT_PARAMS.tintColor;
                state.tintStrength = 0;
                tintPicker.value = state.tintColor;
                tintToggle.sync(false);
                tintFader.sync(false);
                scheduleLivePreview();
            };

            const resetTintStrengthOnly = e => {
                e.preventDefault();
                e.stopPropagation();
                const targetStr = state.tintEnabled ? 60 : 0;
                if (state.tintStrength === targetStr) return;
                state.tintStrength = targetStr;
                tintFader.sync(state.tintEnabled);
                scheduleLivePreview();
            };

            const tintToggle = makeLedToggle('Colorize / Tint', 'Toggle colorize tint • Right-click to reset', () => {
                state.tintEnabled = !state.tintEnabled;
                if (state.tintEnabled && state.tintStrength === 0) state.tintStrength = 60;
                else if (!state.tintEnabled) state.tintStrength = 0;
                tintToggle.sync(state.tintEnabled);
                tintFader.sync(state.tintEnabled);
                scheduleLivePreview();
            }, resetTintSection);

            const tintSwatchFill = el('div', {}, {
                width: '22px', height: '20px', borderRadius: '2px',
                backgroundColor: state.tintColor, cursor: 'pointer', display: 'block'
            });
            const tintSwatchWell = el('div', { title: 'Pick tint color • Right-click to reset' }, {
                padding: '1px', borderRadius: '4px', backgroundColor: '#0e1117',
                borderTop: '1px solid #06070a', borderLeft: '1px solid #06070a',
                borderRight: '1px solid #484f61', borderBottom: '1px solid #484f61',
                boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.9)', flexShrink: '0', cursor: 'pointer'
            }, [tintSwatchFill]);
            const tintPicker = {
                get value() { return state.tintColor; },
                set value(v) { tintSwatchFill.style.backgroundColor = v; }
            };
            tintSwatchWell.addEventListener('contextmenu', resetTintSection);

            const tintFader = makeFader(0, 100, 1, '%', () => state.tintStrength, v => {
                state.tintStrength = v;
                state.tintEnabled = v > 0;
                tintToggle.sync(state.tintEnabled);
                tintFader.sync(state.tintEnabled);
                scheduleLivePreview();
            }, resetTintStrengthOnly);

            const hexToHsv = hex => {
                const clean = String(hex || '#8c96a8').replace('#', '').padEnd(6, '0');
                const r = (parseInt(clean.slice(0, 2), 16) || 0) / 255;
                const g = (parseInt(clean.slice(2, 4), 16) || 0) / 255;
                const b = (parseInt(clean.slice(4, 6), 16) || 0) / 255;
                const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
                let h = 0;
                if (d > 0) {
                    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
                    else if (max === g) h = ((b - r) / d + 2) * 60;
                    else h = ((r - g) / d + 4) * 60;
                }
                return { h, s: max === 0 ? 0 : d / max, v: max };
            };
            const hsvToHex = (h, s, v) => {
                const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
                let r = 0, g = 0, b = 0;
                if (h < 60) { r = c; g = x; }
                else if (h < 120) { r = x; g = c; }
                else if (h < 180) { g = c; b = x; }
                else if (h < 240) { g = x; b = c; }
                else if (h < 300) { r = x; b = c; }
                else { r = c; b = x; }
                const toByte = n => Math.round((n + m) * 255).toString(16).padStart(2, '0');
                return '#' + toByte(r) + toByte(g) + toByte(b);
            };

            const tintPopover = el('div', { 'data-tp-popover': 'true' }, {
                display: 'none',
                position: 'fixed',
                backgroundColor: '#12161d',
                border: '1px solid #00e5ff',
                borderRadius: '6px',
                padding: '8px 10px',
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.95)',
                zIndex: '10007',
                flexDirection: 'column',
                gap: '7px',
                width: '228px'
            });
            document.body.appendChild(tintPopover);

            let tintHsv = { h: 186, s: 1, v: 1 };
            const tintSvThumb = el('div', {}, {
                position: 'absolute', width: '10px', height: '10px', borderRadius: '50%',
                border: '1.5px solid #fff', boxShadow: '0 0 0 1px #000, 0 1px 3px rgba(0,0,0,0.9)',
                transform: 'translate(-50%, -50%)', pointerEvents: 'none', left: '100%', top: '0%'
            });
            const tintSvSquare = el('div', {}, {
                position: 'relative', width: '100%', height: '86px', borderRadius: '4px',
                backgroundColor: 'hsl(186, 100%, 50%)',
                backgroundImage: 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
                border: '1px solid #3c4354', boxSizing: 'border-box', cursor: 'crosshair', touchAction: 'none'
            }, [tintSvThumb]);

            const tintHueThumb = el('div', {}, {
                position: 'absolute', top: '50%', width: '8px', height: '13px', borderRadius: '2px',
                backgroundColor: '#fff', border: '1px solid #000', boxShadow: '0 1px 3px rgba(0,0,0,0.9)',
                transform: 'translate(-50%, -50%)', pointerEvents: 'none', left: '51.6%'
            });
            const tintHueStrip = el('div', {}, {
                position: 'relative', width: '100%', height: '10px', borderRadius: '4px',
                background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)',
                border: '1px solid #3c4354', boxSizing: 'border-box', cursor: 'ew-resize', touchAction: 'none'
            }, [tintHueThumb]);

            const tintPopPreview = el('div', {}, {
                width: '22px', height: '20px', borderRadius: '3px', backgroundColor: state.tintColor,
                border: '1px solid rgba(255,255,255,0.45)', flexShrink: '0'
            });
            const tintHexInput = el('input', { type: 'text', className: 'tp-input', value: state.tintColor.toUpperCase(), maxLength: 7 }, {
                width: '74px', padding: '2px 6px', fontSize: '11px',
                fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace", fontWeight: '700'
            });
            const tintEyeBtn = typeof window.EyeDropper === 'function' ? el('button', {
                type: 'button', className: 'tp-btn', text: '💉', title: 'Sample tint color from screen'
            }, { padding: '2px 6px', fontSize: '11px', lineHeight: '1' }) : null;
            const tintPopResetBtn = el('button', {
                type: 'button', className: 'tp-btn', text: 'Reset', title: 'Reset tint color'
            }, { padding: '1px 6px', fontSize: '10px', marginLeft: 'auto' });

            const syncTintPopoverVisuals = hex => {
                tintSvSquare.style.backgroundColor = `hsl(${Math.round(tintHsv.h)}, 100%, 50%)`;
                tintSvThumb.style.left = `${(tintHsv.s * 100).toFixed(1)}%`;
                tintSvThumb.style.top = `${((1 - tintHsv.v) * 100).toFixed(1)}%`;
                tintHueThumb.style.left = `${((tintHsv.h / 360) * 100).toFixed(1)}%`;
                tintPopPreview.style.backgroundColor = hex;
                tintSwatchFill.style.backgroundColor = hex;
                if (document.activeElement !== tintHexInput) tintHexInput.value = hex.toUpperCase();
            };

            const applyTintHex = hex => {
                state.tintColor = hex;
                syncTintPopoverVisuals(hex);
                if (!state.tintEnabled) {
                    state.tintEnabled = true;
                    if (state.tintStrength === 0) state.tintStrength = 60;
                }
                tintToggle.sync(state.tintEnabled);
                tintFader.sync(state.tintEnabled);
                scheduleLivePreview();
            };

            const bindTintPad = (padEl, onMove) => {
                let dragging = false;
                padEl.addEventListener('pointerdown', e => {
                    if (e.button !== 0) return;
                    e.preventDefault(); e.stopPropagation();
                    dragging = true;
                    padEl.setPointerCapture(e.pointerId);
                    onMove(e);
                });
                padEl.addEventListener('pointermove', e => { if (dragging) onMove(e); });
                const stop = e => {
                    if (!dragging) return;
                    if (e?.pointerId !== undefined && padEl.hasPointerCapture?.(e.pointerId)) padEl.releasePointerCapture(e.pointerId);
                    dragging = false;
                };
                padEl.addEventListener('pointerup', stop);
                padEl.addEventListener('pointercancel', stop);
            };

            bindTintPad(tintSvSquare, e => {
                const r = tintSvSquare.getBoundingClientRect();
                tintHsv.s = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
                tintHsv.v = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
                applyTintHex(hsvToHex(tintHsv.h, tintHsv.s, tintHsv.v));
            });
            bindTintPad(tintHueStrip, e => {
                const r = tintHueStrip.getBoundingClientRect();
                tintHsv.h = Math.max(0, Math.min(359.9, ((e.clientX - r.left) / Math.max(1, r.width)) * 360));
                applyTintHex(hsvToHex(tintHsv.h, tintHsv.s, tintHsv.v));
            });

            tintHexInput.addEventListener('change', () => {
                let raw = tintHexInput.value.trim();
                if (!raw.startsWith('#')) raw = '#' + raw;
                if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
                    tintHsv = hexToHsv(raw);
                    applyTintHex(raw);
                } else {
                    tintHexInput.value = state.tintColor.toUpperCase();
                }
            });
            if (tintEyeBtn) {
                tintEyeBtn.addEventListener('click', async e => {
                    e.stopPropagation();
                    try {
                        const res = await new window.EyeDropper().open();
                        if (res?.sRGBHex) {
                            tintHsv = hexToHsv(res.sRGBHex);
                            applyTintHex(res.sRGBHex);
                        }
                    } catch (_) {}
                });
            }
            tintPopResetBtn.addEventListener('click', e => {
                tintHsv = hexToHsv(DEFAULT_PARAMS.tintColor);
                resetTintSection(e);
                syncTintPopoverVisuals(DEFAULT_PARAMS.tintColor);
            });

            tintPopover.append(
                el('div', {}, {
                    display: 'flex', alignItems: 'center', gap: '6px',
                    borderBottom: '1px solid #2b3240', paddingBottom: '4px'
                }, [
                    el('span', { text: 'TINT COLOR' }, { fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.5px', color: '#80f6ff' }),
                    tintPopResetBtn
                ]),
                tintSvSquare,
                tintHueStrip,
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [
                    tintPopPreview,
                    tintHexInput,
                    tintEyeBtn
                ])
            );

            const closeTintPopover = () => { tintPopover.style.display = 'none'; };
            const onDocClickCloseTint = e => {
                if (tintPopover.style.display !== 'none' && !tintPopover.contains(e.target) && !tintSwatchWell.contains(e.target)) {
                    closeTintPopover();
                }
            };
            document.addEventListener('pointerdown', onDocClickCloseTint, true);

            tintSwatchWell.addEventListener('click', e => {
                e.stopPropagation();
                if (tintPopover.style.display !== 'none') {
                    closeTintPopover();
                    return;
                }
                closeSightlinePopover();
                tintHsv = hexToHsv(state.tintColor);
                syncTintPopoverVisuals(state.tintColor);
                tintPopover.style.display = 'flex';
                const r = tintSwatchWell.getBoundingClientRect();
                const popW = tintPopover.offsetWidth || 228;
                const popH = tintPopover.offsetHeight || 168;
                const top = (r.top - popH - 6 >= 8) ? (r.top - popH - 6) : Math.min(window.innerHeight - popH - 8, r.bottom + 6);
                const left = Math.max(8, Math.min(window.innerWidth - popW - 8, r.left + r.width / 2 - popW / 2));
                tintPopover.style.left = `${Math.round(left)}px`;
                tintPopover.style.top = `${Math.round(top)}px`;
            });

            const resetMaskSection = e => {
                e.preventDefault();
                const defaultRad = Math.max(maskRadInput.min, DEFAULT_PARAMS.circleRadius);
                if (!state.circleMask && state.circleRadius === defaultRad) return;
                state.circleMask = false;
                state.circleRadius = defaultRad;
                maskToggle.sync(false);
                maskRadInput.sync(false);
                scheduleLivePreview();
            };

            const maskToggle = makeLedToggle('Circle Mask', 'Punch out square background into a transparent circle • Right-click to reset', () => {
                state.circleMask = !state.circleMask;
                maskToggle.sync(state.circleMask);
                maskRadInput.sync(state.circleMask);
                scheduleLivePreview();
            }, resetMaskSection);

            const maskRadInput = makeFader(14, 20, 0.5, 'px', () => state.circleRadius, v => {
                state.circleRadius = v;
                if (!state.circleMask) state.circleMask = true;
                maskToggle.sync(true);
                maskRadInput.sync(true);
                scheduleLivePreview();
            }, resetMaskSection);

            const optAll = el('option', { value: 'all', text: 'Both' });
            const optAct = el('option', { value: 'active', text: 'Active (1–4)' });
            const optCd = el('option', { value: 'cooldown', text: 'Cooldown (5)' });
            const frameScopeSelect = el('select', { className: 'tp-input', title: 'Choose which frames/states to recolor' }, {
                padding: '2px 5px', fontSize: '11px', height: '24px', cursor: 'pointer'
            }, [optAll, optAct, optCd]);

            const syncScopeLabels = mode => {
                if (mode === 'flags') {
                    optAll.textContent = 'All Flags';
                    optAct.textContent = 'Regular';
                    optCd.textContent = 'Taken';
                } else if (mode === 'splats') {
                    optAll.textContent = 'Both Teams';
                    optAct.textContent = 'Red Splats';
                    optCd.textContent = 'Blue Splats';
                } else {
                    optAll.textContent = 'Both';
                    optAct.textContent = 'Active (1–4)';
                    optCd.textContent = 'Cooldown (5)';
                }
            };

            const frameScopeWrap = el('div', {}, {
                display: 'none', alignItems: 'center', gap: '4px', marginLeft: '2px', flexShrink: '0'
            }, [
                el('span', { text: 'Scope:' }, { fontSize: '10.5px', color: '#9fb3c8', fontWeight: '600' }),
                frameScopeSelect
            ]);

            const getScopedCells = () => {
                if (!activeTarget || activeTarget.kind !== 'cells') return [];
                const excl = activeTarget.excludedKeys;
                let cells = activeTarget.cells;
                if (activeTarget.id === 'flags') {
                    const sc = state.frameScope || 'all';
                    if (sc === 'active') cells = cells.filter(([, y]) => y === 1);
                    else if (sc === 'cooldown') cells = cells.filter(([, y]) => y === 2);
                }
                return excl && excl.size > 0 ? cells.filter(([x, y]) => !excl.has(`${x},${y}`)) : cells;
            };

            frameScopeSelect.addEventListener('change', async () => {
                const nextScope = frameScopeSelect.value || 'all';
                state.frameScope = nextScope;
                if (activeTarget?.kind === 'extra') {
                    const firstScoped = activeTarget.scopeParams.get(activeTarget.items[0]?.file) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                    const p = nextScope === 'cooldown' ? firstScoped.cooldown : firstScoped.active;
                    loadParams({ ...p, frameScope: nextScope });
                    initialParams = extractColorParams(state);
                } else if (activeTarget?.kind === 'cells' && activeTarget.id === 'flags') {
                    const refKey = nextScope === 'cooldown' ? 'cell:13,2' : 'cell:13,1';
                    const p = State.recolorMeta[refKey]?.params || DEFAULT_PARAMS;
                    loadParams({ ...p, frameScope: nextScope });
                    initialParams = extractColorParams(state);
                }
                triggerScopePulse();
                await renderLivePreview();
            });

            const getTargetDraftKey = t => {
                if (!t) return null;
                if (t.kind === 'cells') return `cells:${t.cells.map(([x, y]) => `${x},${y}`).sort().join(';')}`;
                return `extra:${t.items.map(it => it.file).sort().join(';')}`;
            };

            let draftSaveTimer = null;
            function persistDraft(immediate = false) {
                if (draftSaveTimer) {
                    clearTimeout(draftSaveTimer);
                    draftSaveTimer = null;
                }
                const key = getTargetDraftKey(activeTarget);
                if (!key) return;
                const runSave = () => {
                    draftSaveTimer = null;
                    if (!activeTarget) return;
                    if (areParamsEqual(state, initialParams)) {
                        delete State.recolorDrafts[key];
                    } else {
                        State.recolorDrafts[key] = { ...state };
                    }
                    Storage.saveState();
                };
                if (immediate) runSave();
                else draftSaveTimer = setTimeout(runSave, 200);
            }

            function clearCurrentDraft() {
                if (draftSaveTimer) {
                    clearTimeout(draftSaveTimer);
                    draftSaveTimer = null;
                }
                const key = getTargetDraftKey(activeTarget);
                if (key && State.recolorDrafts[key]) {
                    delete State.recolorDrafts[key];
                    Storage.saveState();
                }
            }

            function scheduleLivePreview() {
                persistDraft(false);
                revertOpenBtn.disabled = !initialParams || areParamsEqual(state, initialParams);
                syncHueTintState();
                if (previewRafPending) return;
                previewRafPending = true;
                requestAnimationFrame(() => {
                    previewRafPending = false;
                    renderLivePreview();
                });
            }

            const loadParams = (params = DEFAULT_PARAMS) => {
                Object.assign(state, DEFAULT_PARAMS, params);
                state.overlayColors = { ...DEFAULT_OVERLAY_COLORS, ...(params.overlayColors || {}) };
                state.overlayAlphas = { ...DEFAULT_OVERLAY_ALPHAS, ...(params.overlayAlphas || {}) };
                state.overlayWidths = { ...DEFAULT_OVERLAY_WIDTHS, ...(params.overlayWidths || {}) };
                state.overlayDashes = { ...DEFAULT_OVERLAY_DASHES, ...(params.overlayDashes || {}) };
                if (!params.overlayColors && params.overlayColor) {
                    for (const k of Object.keys(state.overlayColors)) state.overlayColors[k] = params.overlayColor;
                }
                if (!params.overlayAlphas && params.overlayAlpha !== undefined) {
                    for (const k of Object.keys(state.overlayAlphas)) state.overlayAlphas[k] = Number(params.overlayAlpha);
                }
                if (!params.overlayWidths && params.overlayThickness !== undefined) {
                    for (const k of Object.keys(state.overlayWidths)) state.overlayWidths[k] = Number(params.overlayThickness);
                }
                const linkedCols = new Set(LINKED_PATTERN_IDS.map(id => state.overlayColors[id]));
                const linkedAlphas = new Set(LINKED_PATTERN_IDS.map(id => state.overlayAlphas[id]));
                const linkedWidths = new Set(LINKED_PATTERN_IDS.map(id => state.overlayWidths[id]));
                isOverlayColorLinked = linkedCols.size <= 1 && linkedAlphas.size <= 1 && linkedWidths.size <= 1;
                state.circleRadius = Math.max(maskRadInput.min, Number(state.circleRadius) || DEFAULT_PARAMS.circleRadius);
                hueCtl.sync(); satCtl.sync(); briCtl.sync(); conCtl.sync();
                tintToggle.sync(state.tintEnabled);
                tintPicker.value = state.tintColor;
                tintFader.sync(state.tintEnabled);
                maskToggle.sync(state.circleMask);
                maskRadInput.sync(state.circleMask);
                syncSightlineUI();
                frameScopeSelect.value = state.frameScope || 'all';
                revertOpenBtn.disabled = !initialParams || areParamsEqual(state, initialParams);
                syncHueTintState();
            };

            const getFilterOpts = () => toFilterOpts(state);

            const liveThumbCanvases = new Map();
            const clearLiveThumbCanvases = () => {
                liveThumbCanvases.forEach(list => list.forEach(c => c.remove()));
                liveThumbCanvases.clear();
            };

            const paintLiveCanvasToSlot = (file, srcCanvas) => {
                const T = Config.TILE_SIZE;
                const is5Frame = srcCanvas.width === 5 * T && srcCanvas.height === T;

                const ensureSubCanvas = (container, key, sx, sy, sw, sh) => {
                    let c = container.querySelector(`canvas[data-live-slot="${key}"]`);
                    if (!c) {
                        c = el('canvas', { width: sw, height: sh, 'data-live-slot': key }, {
                            position: 'absolute',
                            inset: '0',
                            width: '100%',
                            height: '100%',
                            imageRendering: 'pixelated',
                            pointerEvents: 'none'
                        });
                        if (!container.style.position || container.style.position === 'static') {
                            container.style.position = 'relative';
                        }
                        container.appendChild(c);
                        if (!liveThumbCanvases.has(file)) liveThumbCanvases.set(file, []);
                        liveThumbCanvases.get(file).push(c);
                    }
                    const ctx = c.getContext('2d');
                    ctx.clearRect(0, 0, sw, sh);
                    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
                };

                const itemBox = animBar.querySelector(`.tp-anim-item-box[data-file="${file}"]`);
                if (itemBox && is5Frame) {
                    const actWell = itemBox.querySelector('.tp-mixer-anim-active')?.parentElement;
                    const inactWell = itemBox.querySelector('.tp-mixer-anim-inactive')?.parentElement;
                    if (actWell) ensureSubCanvas(actWell, 'act', 0, 0, T, T);
                    if (inactWell) ensureSubCanvas(inactWell, 'cd', 4 * T, 0, T, T);
                }

                const staticBox = staticExtrasBar.querySelector(`.tp-static-extra-box[data-file="${file}"]`);
                if (staticBox) {
                    const well = staticBox.querySelector('.tp-specimen-well');
                    if (well) ensureSubCanvas(well, 'static', 0, 0, srcCanvas.width, srcCanvas.height);
                }
            };

            async function renderLivePreview() {
                if (!activeTarget) return;
                const opts = getFilterOpts();
                if (activeTarget.kind === 'cells') {
                    const targetCells = getScopedCells();
                    if (!targetCells.length) return;
                    const T = Config.TILE_SIZE;
                    const box = CanvasEngine.getBoundingBox(targetCells);
                    const bw = box.w * T;
                    const bh = box.h * T;

                    const cropSrc = document.createElement('canvas');
                    cropSrc.width = bw;
                    cropSrc.height = bh;
                    cropSrc.getContext('2d').drawImage(
                        activeTarget.unmodifiedComposite,
                        box.minX * T, box.minY * T, bw, bh,
                        0, 0, bw, bh
                    );

                    const filtered = document.createElement('canvas');
                    filtered.width = bw;
                    filtered.height = bh;
                    CanvasEngine.applyColorFilterToCanvas(cropSrc, filtered.getContext('2d'), bw, bh, opts);
                    if (state.overlayMode && state.overlayMode !== 'none') {
                        CanvasEngine.applyTileOverlay(filtered.getContext('2d'), bw, bh, {
                            mode: state.overlayMode,
                            color: state.overlayColor,
                            colors: state.overlayColors,
                            alpha: state.overlayAlpha,
                            alphas: state.overlayAlphas || null,
                            widths: state.overlayWidths || null,
                            dashes: state.overlayDashes || null,
                            thickness: state.overlayThickness,
                            outline: state.overlayOutline
                        });
                    }
                    if (state.circleMask) {
                        const isMars = activeTarget.cells.length === 4 && activeTarget.cells.every(([cx, cy]) => (cx === 12 || cx === 13) && (cy === 9 || cy === 10));
                        CanvasEngine.applyCircleMask(filtered.getContext('2d'), bw, bh, {
                            radius: state.circleRadius,
                            isMarsBall: isMars,
                            marsOrigin: isMars ? { x: (13 - box.minX) * T, y: (10 - box.minY) * T } : null
                        });
                    }

                    const mainCompositeCtx = CanvasEngine.compositeCanvas.getContext('2d');
                    mainCompositeCtx.clearRect(0, 0, CanvasEngine.compositeCanvas.width, CanvasEngine.compositeCanvas.height);
                    mainCompositeCtx.drawImage(activeTarget.unmodifiedComposite, 0, 0);
                    targetCells.forEach(([x, y]) => {
                        const lx = (x - box.minX) * T;
                        const ly = (y - box.minY) * T;
                        mainCompositeCtx.clearRect(x * T, y * T, T, T);
                        mainCompositeCtx.drawImage(filtered, lx, ly, T, T, x * T, y * T, T, T);
                    });
                    redrawMainCanvas();
                    if (isPreviewOpen) MapPreview.render();
                    if ((isInspectMode || RecolorBar.isEditing) && !State.hoveredCell && !State.hoveredAnimInfo && !State.previewHoveredTarget) {
                        refreshPinnedRecolorInspect();
                    }
                } else if (activeTarget.kind === 'extra') {
                    const T = Config.TILE_SIZE;
                    const scope = state.frameScope || 'all';
                    const curColor = extractColorParams(state);
                    const pendingThumbFiles = [];
                    for (const item of activeTarget.items) {
                        if (activeTarget.excludedKeys?.has(item.file)) {
                            delete State.liveExtraCanvases[item.file];
                            const prevVal = activeTarget.prevAssignments.get(item.file) ?? null;
                            if (State.extraAssignments[item.file] !== prevVal) {
                                State.extraAssignments[item.file] = prevVal;
                                refreshBottomBars();
                            }
                            continue;
                        }
                        const snapImg = activeTarget.extraSnapshots.get(item.file);
                        if (!snapImg) continue;
                        const savedScoped = activeTarget.scopeParams.get(item.file) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                        const actP = (scope === 'active' || scope === 'all') ? curColor : savedScoped.active;
                        const cdP = (scope === 'cooldown' || scope === 'all') ? curColor : savedScoped.cooldown;

                        if (isDefaultParams(actP) && isDefaultParams(cdP)) {
                            delete State.liveExtraCanvases[item.file];
                            liveThumbCanvases.get(item.file)?.forEach(c => c.remove());
                            liveThumbCanvases.delete(item.file);
                            const orig = activeTarget.origSources.get(item.file) ?? null;
                            if (State.extraAssignments[item.file] !== orig) {
                                const prevUrl = State.extraAssignments[item.file];
                                if (State.isLocalDataUrl(prevUrl)) ImageLoader.evictExternalCache(prevUrl);
                                State.extraAssignments[item.file] = orig;
                                refreshBottomBars();
                            }
                            continue;
                        }

                        const w = snapImg.naturalWidth;
                        const h = snapImg.naturalHeight;
                        const is5FrameSheet = w === 5 * T && h === T;
                        const isSplatsSheet = item.file === 'splats.png' && h >= 2;

                        const renderPass = p => {
                            if (isDefaultParams(p)) return snapImg;
                            const c = document.createElement('canvas');
                            c.width = w;
                            c.height = h;
                            CanvasEngine.applyColorFilterToCanvas(snapImg, c.getContext('2d'), w, h, toFilterOpts(p));
                            if (p.circleMask && item.file !== 'splats.png') {
                                CanvasEngine.applyCircleMask(c.getContext('2d'), w, h, { radius: p.circleRadius });
                            }
                            return c;
                        };

                        let out = State.liveExtraCanvases[item.file];
                        if (!out || out.width !== w || out.height !== h) {
                            out = document.createElement('canvas');
                            out.width = w;
                            out.height = h;
                            State.liveExtraCanvases[item.file] = out;
                        }
                        const outCtx = out.getContext('2d');
                        outCtx.clearRect(0, 0, w, h);
                        if (is5FrameSheet) {
                            outCtx.drawImage(renderPass(actP), 0, 0, 4 * T, T, 0, 0, 4 * T, T);
                            outCtx.drawImage(renderPass(cdP), 4 * T, 0, T, T, 4 * T, 0, T, T);
                        } else if (isSplatsSheet) {
                            const halfH = Math.floor(h / 2);
                            outCtx.drawImage(renderPass(actP), 0, 0, w, halfH, 0, 0, w, halfH);
                            outCtx.drawImage(renderPass(cdP), 0, halfH, w, h - halfH, 0, halfH, w, h - halfH);
                        } else {
                            outCtx.drawImage(renderPass(actP), 0, 0);
                        }
                        pendingThumbFiles.push({ file: item.file, canvas: out });
                    }

                    if (pendingThumbFiles.length > 0) {
                        for (const { file, canvas } of pendingThumbFiles) {
                            paintLiveCanvasToSlot(file, canvas);
                        }
                    }
                    if (isPreviewOpen) MapPreview.render();
                    if ((isInspectMode || RecolorBar.isEditing) && !State.hoveredCell && !State.hoveredAnimInfo && !State.previewHoveredTarget) {
                        refreshPinnedRecolorInspect();
                    }
                }
            }

            async function commitCurrent(closeAfter = false) {
                if (!activeTarget) return false;
                clearCurrentDraft();
                if (areParamsEqual(state, initialParams)) {
                    activeTarget = null;
                    State.liveExtraCanvases = {};
                    initialParams = null;
                    loadParams(DEFAULT_PARAMS);
                    syncToolButtonStyle();
                    redrawMainCanvas();
                    refreshAnimHighlights();
                    if (closeAfter) close();
                    return false;
                }

                const savedTitle = activeTarget.title;
                const scopedCells = activeTarget.kind === 'cells' ? getScopedCells() : null;
                const pulsePayload = activeTarget.kind === 'cells'
                ? { cells: scopedCells }
                : { files: activeTarget.items.map(it => it.file) };
                const resetToOriginal = isDefaultParams();
                const savedParams = extractColorParams(state);

                if (activeTarget.kind === 'cells') {
                    if (resetToOriginal) {
                        scopedCells.forEach(([x, y]) => {
                            State.cellAssignments[`${x},${y}`] = activeTarget.origSources.get(`${x},${y}`);
                            State.clearCellRecolor(x, y);
                        });
                    } else {
                        const T = Config.TILE_SIZE;
                        const box = CanvasEngine.getBoundingBox(scopedCells);
                        const bw = box.w * T;
                        const bh = box.h * T;

                        const cropSrc = document.createElement('canvas');
                        cropSrc.width = bw;
                        cropSrc.height = bh;
                        cropSrc.getContext('2d').drawImage(activeTarget.unmodifiedComposite, box.minX * T, box.minY * T, bw, bh, 0, 0, bw, bh);

                        const filtered = document.createElement('canvas');
                        filtered.width = bw;
                        filtered.height = bh;
                        CanvasEngine.applyColorFilterToCanvas(cropSrc, filtered.getContext('2d'), bw, bh, getFilterOpts());
                        if (state.overlayMode && state.overlayMode !== 'none') {
                            CanvasEngine.applyTileOverlay(filtered.getContext('2d'), bw, bh, {
                                mode: state.overlayMode,
                                color: state.overlayColor,
                                colors: state.overlayColors,
                                alpha: state.overlayAlpha,
                                alphas: state.overlayAlphas || null,
                                widths: state.overlayWidths || null,
                                dashes: state.overlayDashes || null,
                                thickness: state.overlayThickness,
                                outline: state.overlayOutline
                            });
                        }
                        if (state.circleMask) {
                            const isMars = scopedCells.length === 4 && scopedCells.every(([cx, cy]) => (cx === 12 || cx === 13) && (cy === 9 || cy === 10));
                            CanvasEngine.applyCircleMask(filtered.getContext('2d'), bw, bh, {
                                radius: state.circleRadius,
                                isMarsBall: isMars,
                                marsOrigin: isMars ? { x: (13 - box.minX) * T, y: (10 - box.minY) * T } : null
                            });
                        }

                        const outCanvas = document.createElement('canvas');
                        outCanvas.width = bw;
                        outCanvas.height = bh;
                        const outCtx = outCanvas.getContext('2d');
                        scopedCells.forEach(([x, y]) => {
                            const lx = (x - box.minX) * T;
                            const ly = (y - box.minY) * T;
                            outCtx.drawImage(filtered, lx, ly, T, T, lx, ly, T, T);
                        });

                        const dataUrl = outCanvas.toDataURL('image/png');
                        const img = await ImageLoader.loadExternalCORS(dataUrl);
                        if (img) CanvasEngine.registerCustomCellImage(dataUrl, img, box);
                        scopedCells.forEach(([x, y]) => {
                            State.cellAssignments[`${x},${y}`] = dataUrl;
                            State.recolorMeta[`cell:${x},${y}`] = {
                                source: activeTarget.origSources.get(`${x},${y}`),
                                params: { ...savedParams }
                            };
                        });
                    }
                } else if (activeTarget.kind === 'extra') {
                    const scope = state.frameScope || 'all';
                    for (const item of activeTarget.items) {
                        if (activeTarget.excludedKeys?.has(item.file)) continue;
                        const existing = activeTarget.scopeParams.get(item.file) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                        if (scope === 'active') existing.active = { ...savedParams };
                        else if (scope === 'cooldown') existing.cooldown = { ...savedParams };
                        else { existing.active = { ...savedParams }; existing.cooldown = { ...savedParams }; }

                        if (isDefaultParams(existing.active) && isDefaultParams(existing.cooldown)) {
                            State.extraAssignments[item.file] = activeTarget.origSources.get(item.file) ?? null;
                            State.clearExtraRecolor(item.file);
                        } else {
                            const liveCanvas = State.liveExtraCanvases[item.file];
                            if (liveCanvas) {
                                const finalUrl = liveCanvas.toDataURL('image/png');
                                await ImageLoader.loadExternalCORS(finalUrl);
                                State.extraAssignments[item.file] = finalUrl;
                            }
                            State.recolorMeta[`extra:${item.file}`] = {
                                source: activeTarget.origSources.get(item.file) ?? null,
                                activeParams: { ...existing.active },
                                cooldownParams: { ...existing.cooldown }
                            };
                        }
                    }
                }

                clearLiveThumbCanvases();
                activeTarget = null;
                State.liveExtraCanvases = {};
                savedMetaSnapshot = null;
                loadParams(DEFAULT_PARAMS);
                syncToolButtonStyle();
                await syncAllUI(true);
                flashSavedFeedback(savedTitle, pulsePayload);
                if (closeAfter) close();
                return true;
            }

            async function revertCurrent() {
                if (!activeTarget) return;
                clearLiveThumbCanvases();
                State.liveExtraCanvases = {};
                if (activeTarget.kind === 'cells') {
                    for (const [key, val] of activeTarget.prevAssignments.entries()) {
                        State.cellAssignments[key] = val;
                    }
                    if (savedMetaSnapshot) State.recolorMeta = JSON.parse(JSON.stringify(savedMetaSnapshot));
                    CanvasEngine.rebuildComposite();
                    redrawMainCanvas();
                    if (isPreviewOpen) MapPreview.render();
                } else if (activeTarget.kind === 'extra') {
                    for (const item of activeTarget.items) {
                        State.extraAssignments[item.file] = activeTarget.prevAssignments.get(item.file) ?? null;
                    }
                    if (savedMetaSnapshot) State.recolorMeta = JSON.parse(JSON.stringify(savedMetaSnapshot));
                    refreshBottomBars();
                    if (isPreviewOpen) {
                        await MapPreview.refreshExtras();
                        MapPreview.render();
                    }
                }
            }

            function isSameTarget(a, b) {
                if (!a || !b || a.kind !== b.kind) return false;
                if (a.kind === 'cells') {
                    if (a.cells.length !== b.cells.length) return false;
                    const setA = new Set(a.cells.map(([x, y]) => `${x},${y}`));
                    return b.cells.every(([x, y]) => setA.has(`${x},${y}`));
                }
                if ((a.initialScope || '') !== (b.initialScope || '')) return false;
                if (a.items.length !== b.items.length) return false;
                const setA = new Set(a.items.map(it => it.file));
                return b.items.every(it => setA.has(it.file));
            }

            async function openForTarget(nextTarget) {
                if (!nextTarget) return;
                if (isSameTarget(activeTarget, nextTarget)) {
                    await commitCurrent(true);
                    return;
                }
                if (StampMode.isActive) StampMode.exit();
                if (activeTarget) await commitCurrent(false);
                initialParams = null;
                savedMetaSnapshot = JSON.parse(JSON.stringify(State.recolorMeta));
                isToolMode = true;

                if (nextTarget.kind === 'cells') {
                    const prevAssignments = new Map();
                    const origSources = new Map();
                    const T = Config.TILE_SIZE;

                    const firstCell = nextTarget.cells.at(0);
                    const firstMeta = firstCell ? State.recolorMeta[`cell:${firstCell.at(0)},${firstCell.at(1)}`] : null;
                    const isMars = nextTarget.cells.length === 4 && nextTarget.cells.every(([cx, cy]) => (cx === 12 || cx === 13) && (cy === 9 || cy === 10));
                    const isPhysicsBall = isMars || nextTarget.cells.every(([cx, cy]) => (cx === 14 || cx === 15) && cy === 0);
                    maskRadInput.min = isPhysicsBall ? '19' : '14';
                    sightlineBtn.style.display = isPhysicsBall ? 'none' : 'inline-flex';
                    const loadedParams = { ...DEFAULT_PARAMS, ...(firstMeta?.params || {}) };
                    if (isPhysicsBall && loadedParams.circleRadius < 19) loadedParams.circleRadius = 19;
                    if (isMars && !firstMeta?.params?.circleMask) loadedParams.circleRadius = 20;
                    loadParams(loadedParams);
                    initialParams = extractColorParams(state);

                    const initialComposite = document.createElement('canvas');
                    initialComposite.width = CanvasEngine.compositeCanvas.width;
                    initialComposite.height = CanvasEngine.compositeCanvas.height;
                    initialComposite.getContext('2d').drawImage(CanvasEngine.compositeCanvas, 0, 0);

                    const unmodifiedComposite = document.createElement('canvas');
                    unmodifiedComposite.width = initialComposite.width;
                    unmodifiedComposite.height = initialComposite.height;
                    const uCtx = unmodifiedComposite.getContext('2d');
                    uCtx.drawImage(initialComposite, 0, 0);

                    for (const [x, y] of nextTarget.cells) {
                        const key = `${x},${y}`;
                        const curVal = State.cellAssignments[key];
                        prevAssignments.set(key, curVal);

                        const meta = State.recolorMeta[`cell:${key}`];
                        let origVal = meta ? meta.source : curVal;
                        if (typeof origVal === 'number' && !State.packs[origVal]) {
                            origVal = State.basePackIndex;
                        }
                        origSources.set(key, origVal);

                        if (meta) {
                            uCtx.clearRect(x * T, y * T, T, T);
                            if (State.isCellCustom(origVal)) {
                                const cImg = await ImageLoader.loadExternalCORS(origVal);
                                if (cImg) uCtx.drawImage(cImg, x * T, y * T, T, T, x * T, y * T, T, T);
                            } else {
                                const pImg = await ImageLoader.loadPackImage(State.packs[origVal] || State.basePack);
                                if (pImg) uCtx.drawImage(pImg, x * T, y * T, T, T, x * T, y * T, T, T);
                            }
                        }
                    }

                    activeTarget = { ...nextTarget, prevAssignments, origSources, unmodifiedComposite, initialComposite };
                } else {
                    const prevAssignments = new Map();
                    const origSources = new Map();
                    const extraSnapshots = new Map();
                    const initialUrls = new Map();
                    const scopeParams = new Map();

                    const getScopedFromMeta = meta => {
                        if (!meta) return { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                        if (meta.activeParams || meta.cooldownParams) {
                            return {
                                active: { ...DEFAULT_PARAMS, ...(meta.activeParams || {}) },
                                cooldown: { ...DEFAULT_PARAMS, ...(meta.cooldownParams || {}) }
                            };
                        }
                        const legacy = { ...DEFAULT_PARAMS, ...(meta.params || {}) };
                        return { active: { ...legacy }, cooldown: { ...legacy } };
                    };

                    for (const item of nextTarget.items) {
                        const curVal = State.extraAssignments[item.file] ?? null;
                        prevAssignments.set(item.file, curVal);
                        const curRes = await ImageLoader.resolveExtraAssignment(item.file);
                        initialUrls.set(item.file, curRes.url || '');

                        const meta = State.recolorMeta[`extra:${item.file}`];
                        const origVal = meta ? meta.source : curVal;
                        origSources.set(item.file, origVal);
                        scopeParams.set(item.file, getScopedFromMeta(meta));

                        let origImg = null;
                        if (origVal === null) {
                            origImg = await ImageLoader.loadExternalCORS(`/images/${item.file}`);
                        } else if (State.isCustomUrlAssignment(origVal)) {
                            origImg = await ImageLoader.loadExternalCORS(origVal);
                        } else if (State.packs[origVal]) {
                            origImg = await ImageLoader.loadExtraImage(State.packs[origVal], item.file);
                        }
                        if (origImg) extraSnapshots.set(item.file, origImg);
                    }

                    const firstScoped = scopeParams.get(nextTarget.items[0]?.file) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                    const hasSplit = !areParamsEqual(firstScoped.active, firstScoped.cooldown);
                    const initScope = nextTarget.initialScope || (hasSplit ? 'active' : 'all');
                    const initParams = initScope === 'cooldown' ? firstScoped.cooldown : firstScoped.active;
                    maskRadInput.min = '14';
                    sightlineBtn.style.display = 'none';
                    loadParams({ ...initParams, frameScope: initScope });
                    initialParams = extractColorParams(state);
                    activeTarget = { ...nextTarget, prevAssignments, origSources, extraSnapshots, initialUrls, scopeParams };
                }

                let hasMixedEdits = false;
                const mixedCells = [];
                const mixedFiles = new Set();
                if (nextTarget.kind === 'cells' && nextTarget.cells.length > 1) {
                    const firstP = State.recolorMeta[`cell:${nextTarget.cells[0][0]},${nextTarget.cells[0][1]}`]?.params || DEFAULT_PARAMS;
                    nextTarget.cells.forEach(([cx, cy]) => {
                        const p = State.recolorMeta[`cell:${cx},${cy}`]?.params || DEFAULT_PARAMS;
                        if (!areParamsEqual(firstP, p)) mixedCells.push([cx, cy]);
                    });
                    hasMixedEdits = mixedCells.length > 0;
                } else if (nextTarget.kind === 'extra' && nextTarget.items.length > 1) {
                    const firstScoped = activeTarget.scopeParams.get(nextTarget.items[0].file) || { active: DEFAULT_PARAMS, cooldown: DEFAULT_PARAMS };
                    nextTarget.items.forEach(it => {
                        const sc = activeTarget.scopeParams.get(it.file) || { active: DEFAULT_PARAMS, cooldown: DEFAULT_PARAMS };
                        if (!areParamsEqual(firstScoped.active, sc.active) || !areParamsEqual(firstScoped.cooldown, sc.cooldown)) {
                            mixedFiles.add(it.file);
                        }
                    });
                    hasMixedEdits = mixedFiles.size > 0;
                }
                const mixedEntries = [];
                const recipeGroups = new Map();
                const addGroupedRecipe = (key, label, metaObj) => {
                    const sig = JSON.stringify(metaObj?.params || { a: metaObj?.activeParams, c: metaObj?.cooldownParams });
                    let grp = recipeGroups.get(sig);
                    if (!grp) {
                        grp = { keys: [], labels: [] };
                        recipeGroups.set(sig, grp);
                    }
                    grp.keys.push(key);
                    grp.labels.push(label);
                };

                if (nextTarget.kind === 'cells' && hasMixedEdits) {
                    nextTarget.cells.forEach(([cx, cy]) => {
                        const key = `${cx},${cy}`;
                        const meta = State.recolorMeta[`cell:${key}`];
                        if (meta) {
                            const label = Config.SINGLE_TILE_NAMES[key] || `Tile (${cy + 1},${cx + 1})`;
                            addGroupedRecipe(key, label, meta);
                        }
                    });
                } else if (nextTarget.kind === 'extra' && hasMixedEdits) {
                    nextTarget.items.forEach(it => {
                        const meta = State.recolorMeta[`extra:${it.file}`];
                        if (meta) {
                            addGroupedRecipe(it.file, it.label, meta);
                        }
                    });
                }

                for (const grp of recipeGroups.values()) {
                    const combinedLabel = grp.labels.length === 1
                    ? grp.labels[0]
                    : `${grp.labels.length} items (${grp.labels.slice(0, 2).join(', ')}${grp.labels.length > 2 ? '…' : ''})`;
                    mixedEntries.push({ keys: grp.keys, label: combinedLabel });
                }

                const totalTargetCount = nextTarget.kind === 'cells' ? nextTarget.cells.length : nextTarget.items.length;
                const totalEditedCount = Array.from(recipeGroups.values()).reduce((sum, g) => sum + g.keys.length, 0);
                const allItemsAlreadyEdited = totalEditedCount >= totalTargetCount;

                activeTarget.mixedCells = mixedCells;
                activeTarget.mixedFiles = mixedFiles;
                activeTarget.mixedEntries = mixedEntries;
                activeTarget.excludedKeys = allItemsAlreadyEdited
                    ? new Set()
                : new Set(mixedEntries.flatMap(en => en.keys));
                syncMixedBadgeText();
                mixedEditBadge.style.display = hasMixedEdits ? 'inline-block' : 'none';
                if (hasMixedEdits) {
                    mixedEditBadge.classList.remove('tp-mixed-badge-pop');
                    void mixedEditBadge.offsetWidth;
                    mixedEditBadge.classList.add('tp-mixed-badge-pop');
                }
                const isAnimSheetTarget = nextTarget.kind === 'extra' && nextTarget.items.every(it => it.file !== 'splats.png' && it.file !== 'gravitywell.png');
                const isSplatsTarget = nextTarget.kind === 'extra' && nextTarget.items.length === 1 && nextTarget.items[0].file === 'splats.png';
                const isFlagsGroup = nextTarget.kind === 'cells' && nextTarget.id === 'flags';
                syncScopeLabels(isFlagsGroup ? 'flags' : (isSplatsTarget ? 'splats' : 'anim'));
                frameScopeWrap.style.display = (((isAnimSheetTarget || isSplatsTarget) && !nextTarget.initialScope) || isFlagsGroup) ? 'inline-flex' : 'none';
                if (isFlagsGroup) {
                    const row1P = State.recolorMeta['cell:13,1']?.params || DEFAULT_PARAMS;
                    const row2P = State.recolorMeta['cell:13,2']?.params || DEFAULT_PARAMS;
                    if (!areParamsEqual(row1P, row2P)) {
                        loadParams({ ...row1P, frameScope: 'active' });
                        initialParams = extractColorParams(state);
                    }
                }

                const draftKey = getTargetDraftKey(nextTarget);
                const savedDraft = draftKey ? State.recolorDrafts[draftKey] : null;
                const hasRestoredDraft = Boolean(savedDraft && !areParamsEqual(savedDraft, initialParams));
                if (hasRestoredDraft) {
                    loadParams(savedDraft);
                }

                targetBadge.textContent = activeTarget.title;
                if (bayWrap.style.display === 'none' || bayWrap.offsetHeight < 10) {
                    animateBay(true);
                }
                if (nextTarget.kind === 'extra' && nextTarget.items.some(it => it.file === 'gravitywell.png')) {
                    showWorkshopNotice('TagPro no longer renders gravitywell.png in-game — applying changes will upload a file with no visual effect (recolor the Gravity Well Center Tile in tiles.png instead).', null, 7000);
                }
                syncToolButtonStyle();
                redrawMainCanvas();
                refreshAnimHighlights();
                refreshPinnedRecolorInspect();
                if (hasRestoredDraft) {
                    if (workshopNotice.dataset.isDraftBanner === 'true') {
                        delete workshopNotice.dataset.isDraftBanner;
                        workshopNotice.onclick = null;
                        workshopNotice.style.display = 'none';
                        if (workshopNoticeTimer) {
                            clearTimeout(workshopNoticeTimer);
                            workshopNoticeTimer = null;
                        }
                    }
                    flashInfoToast('↺ Restored unsaved draft');
                    renderLivePreview();
                }

                if (editPulseRaf) cancelAnimationFrame(editPulseRaf);
                if (activeTarget.kind === 'cells') {
                    const tickEditPulse = () => {
                        if (!activeTarget || activeTarget.kind !== 'cells') {
                            editPulseRaf = null;
                            return;
                        }
                        redrawMainCanvas();
                        editPulseRaf = requestAnimationFrame(tickEditPulse);
                    };
                    editPulseRaf = requestAnimationFrame(tickEditPulse);
                }
            }

            let brushHue = 45;
            let brushAnimTimer = null;

            const makePaintbrushCursor = hue => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                const c1 = `hsl(${hue}, 88%, 68%)`;
                const c2 = `hsl(${(hue + 55) % 360}, 88%, 62%)`;
                const svg = `<svg xmlns="${ns}" width="24" height="24" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><path d="M18.3 2.7a2.4 2.4 0 0 1 3.4 3.4l-9.2 9.2-3.4-3.4 9.2-9.2zM8.1 13.3l2.6 2.6c-.8 2.4-2.5 4.2-6.2 4.6 1.1-1.9 1.6-4.5 3.6-7.2z" fill="url(#g)" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
                return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 4 20, crosshair`;
            };

            const TARGET_CURSOR = (() => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                const svg = `<svg xmlns="${ns}" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#000" stroke-width="3"/><circle cx="12" cy="12" r="8" fill="none" stroke="#ffd700" stroke-width="1.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="#000" stroke-width="3" stroke-linecap="round"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="#ffd700" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#ffd700"/></svg>`;
                return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, zoom-in`;
            })();

            const applyCanvasCursors = targetCursor => {
                canvasWrap.style.cursor = targetCursor;
                document.querySelectorAll('.tp-anim-group-box, .tp-static-extra-box').forEach(box => {
                    box.style.cursor = targetCursor;
                });
                MapPreview.canvas.style.cursor = targetCursor;
            };

            function syncToolButtonStyle() {
                const isArmed = isToolMode && !activeTarget;
                const isEditing = Boolean(activeTarget);

                recolorToolBtn.classList.toggle('tp-recolor-armed', isArmed);
                recolorArmPrompt.style.display = isArmed ? 'block' : 'none';
                syncModeLightStrip();
                recolorLed.classList.remove('is-amber', 'is-cyan');
                if (isArmed) {
                    recolorLed.classList.add('is-cyan');
                    recolorToolBtn.title = 'Recolor Tool Armed: Click any tile or group to recolor (Esc to cancel)';
                    UIHelpers.applyPrimaryToolKeycap(recolorToolBtn, { theme: 'cyan', state: 'armed' });
                } else if (isEditing) {
                    recolorLed.classList.add('is-cyan');
                    recolorToolBtn.title = 'Recolor Tool Active: Click Done or toggle to finish';
                    UIHelpers.applyPrimaryToolKeycap(recolorToolBtn, { theme: 'cyan', state: 'active' });
                } else {
                    recolorToolBtn.title = 'Recolor Tool [R] (or Right-Click anywhere)';
                    UIHelpers.applyPrimaryToolKeycap(recolorToolBtn, { theme: 'cyan', state: 'idle' });
                }

                if (isEditing) {
                    undoBtn.disabled = true;
                    redoBtn.disabled = true;
                } else {
                    syncUndoRedoButtons();
                }

                const altCloneActive = State.isAltHeld && !document.querySelector('[data-tp-submodal="true"]') && !StampMode.isActive;

                if (isToolMode && !StampMode.isActive) {
                    applyCanvasCursors(makePaintbrushCursor(brushHue));
                    if (!brushAnimTimer) {
                        brushAnimTimer = setInterval(() => {
                            brushHue = (brushHue + 6) % 360;
                            applyCanvasCursors(makePaintbrushCursor(brushHue));
                        }, 120);
                    }
                } else {
                    if (brushAnimTimer) {
                        clearInterval(brushAnimTimer);
                        brushAnimTimer = null;
                    }
                    const targetCursor = (StampMode.isActive || altCloneActive)
                    ? StampMode.cursor
                    : (isInspectMode ? TARGET_CURSOR : 'pointer');
                    applyCanvasCursors(targetCursor);
                }
            }

            function close() {
                if (scopePulseTimer) { clearTimeout(scopePulseTimer); scopePulseTimer = null; }
                scopePulseActive = false;

                if (editPulseRaf) {
                    cancelAnimationFrame(editPulseRaf);
                    editPulseRaf = null;
                }
                clearLiveThumbCanvases();
                activeTarget = null;
                State.liveExtraCanvases = {};
                isToolMode = false;
                syncToolButtonStyle();
                redrawMainCanvas();
                refreshAnimHighlights();
                loadParams(DEFAULT_PARAMS);
                closeMixedPopover();
                closeTintPopover();
                closeSightlinePopover();
                saveToast.style.opacity = '0';
                saveToast.style.display = 'none';
                mixedEditBadge.style.display = 'none';
                frameScopeWrap.style.display = 'none';
                animateBay(false);
                if (!State.hoveredCell && !State.hoveredAnimInfo && !State.previewHoveredTarget) {
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                }
            }

            revertOpenBtn.addEventListener('click', async () => {
                if (!initialParams) return;
                loadParams({ ...initialParams, frameScope: state.frameScope });
                persistDraft(true);
                await renderLivePreview();
            });

            resetSlidersBtn.addEventListener('click', async () => {
                loadParams(DEFAULT_PARAMS);
                persistDraft(true);
                await renderLivePreview();
            });
            const OVERLAY_PATTERNS = [
                { id: 'grid', bit: 1, label: 'Border □' },
                { id: 'cross', bit: 2, label: 'Cross +' },
                { id: 'diag', bit: 4, label: 'Diag ×' },
                { id: 'deg30', bit: 16, label: '30° ✳' },
                { id: 'dots', bit: 8, label: 'Dots ⁘' }
            ];

            const maskToOverlayMode = mask => {
                const parts = OVERLAY_PATTERNS.filter(p => mask & p.bit).map(p => p.id);
                return parts.length ? parts.join('+') : 'none';
            };

            const sightlineLed = el('span', { className: 'tp-led-dot' });
            const sightlineLbl = el('span', { text: 'Sightlines ▾' });
            const sightlineBtn = el('button', {
                type: 'button',
                className: 'tp-btn',
                title: 'Mix & match procedural alignment sightlines with per-pattern colors • Right-click to clear'
            }, {
                height: '24px', padding: '0 8px', fontSize: '11px', fontWeight: '700',
                display: 'inline-flex', alignItems: 'center', gap: '5px', flexShrink: '0', outline: 'none'
            }, [sightlineLed, sightlineLbl]);

            const sightlinePopover = el('div', { 'data-tp-popover': 'true' }, {
                display: 'none',
                position: 'fixed',
                backgroundColor: '#171b22',
                border: '1px solid #00e5ff',
                borderRadius: '6px',
                padding: '9px 11px',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.9)',
                zIndex: '10006',
                flexDirection: 'column',
                gap: '8px',
                width: '316px'
            });
            document.body.appendChild(sightlinePopover);

            const patternSubPopover = el('div', { 'data-tp-popover': 'true' }, {
                display: 'none',
                position: 'fixed',
                backgroundColor: '#12161d',
                border: '1px solid #ffd166',
                borderRadius: '6px',
                padding: '8px 10px',
                boxShadow: '0 12px 30px rgba(0, 0, 0, 0.95)',
                zIndex: '10007',
                flexDirection: 'column',
                gap: '7px',
                width: '240px'
            });
            document.body.appendChild(patternSubPopover);

            const closePatternSubPopover = () => {
                patternSubPopover.style.display = 'none';
                patternSubPopover.dataset.openPattern = '';
                syncSightlineUI();
            };

            const closeSightlinePopover = () => {
                closePatternSubPopover();
                sightlinePopover.style.display = 'none';
            };
            const onDocClickCloseSightline = e => {
                if (patternSubPopover.style.display !== 'none' && !patternSubPopover.contains(e.target) && !e.target.closest?.('[data-pat-swatch]')) {
                    closePatternSubPopover();
                }
                if (sightlinePopover.style.display !== 'none' && !sightlinePopover.contains(e.target) && !patternSubPopover.contains(e.target) && !sightlineBtn.contains(e.target)) {
                    closeSightlinePopover();
                }
            };
            document.addEventListener('pointerdown', onDocClickCloseSightline, true);

            const LINKED_PATTERN_IDS = ['grid', 'cross', 'diag', 'dots'];
            let isOverlayColorLinked = true;
            let focusedOverlayId = 'grid';

            const syncSightlineUI = () => {
                const mask = CanvasEngine.parseOverlayMask(state.overlayMode);
                const active = mask > 0;
                const cyanRecessShadow = 'inset 3px 3px 6px rgba(0, 0, 0, 0.94), inset 0 0 14px rgba(0, 229, 255, 0.36), inset -1px -1px 0 rgba(128, 246, 255, 0.28), 0 0 8px rgba(0, 229, 255, 0.24)';
                const applyCyanLatchStyle = (targetBtn, isLit, extraRing = '') => {
                    targetBtn.style.borderTopColor = isLit ? '#090d11' : '';
                    targetBtn.style.borderLeftColor = isLit ? '#090d11' : '';
                    targetBtn.style.borderRightColor = isLit ? '#4ea8b8' : '';
                    targetBtn.style.borderBottomColor = isLit ? '#4ea8b8' : '';
                    targetBtn.style.color = isLit ? '#9af8ff' : '#cbd5e1';
                    targetBtn.style.backgroundColor = isLit ? '#102730' : '';
                    targetBtn.style.backgroundImage = isLit ? 'linear-gradient(155deg, #0d2028 0%, #163642 100%)' : '';
                    targetBtn.style.textShadow = isLit ? '0 0 8px rgba(0, 229, 255, 0.55)' : '';
                    targetBtn.style.boxShadow = extraRing
                        ? (isLit ? `${cyanRecessShadow}, ${extraRing}` : extraRing)
                    : (isLit ? cyanRecessShadow : '');
                };

                sightlineBtn.classList.toggle('tp-btn-latched', active);
                sightlineLed.classList.toggle('is-cyan', active);
                applyCyanLatchStyle(sightlineBtn, active);

                const activePats = OVERLAY_PATTERNS.filter(p => mask & p.bit);
                sightlineLbl.textContent = activePats.length === 1
                    ? (activePats[0].label + ' ▾')
                : (activePats.length > 1 ? ('Sightlines (' + activePats.length + ') ▾') : 'Sightlines ▾');

                ovLinkBtn.classList.toggle('tp-btn-latched', isOverlayColorLinked);
                ovLinkLed.classList.toggle('is-cyan', isOverlayColorLinked);
                applyCyanLatchStyle(ovLinkBtn, isOverlayColorLinked);

                ovOutlineBtn.classList.toggle('tp-btn-latched', Boolean(state.overlayOutline));
                ovOutlineLed.classList.toggle('is-cyan', Boolean(state.overlayOutline));
                applyCyanLatchStyle(ovOutlineBtn, Boolean(state.overlayOutline));

                if (typeof syncSubPopoverFields === 'function') syncSubPopoverFields();

                const openPatId = patternSubPopover.dataset.openPattern || '';
                ovModeBtns.forEach(({ id, bit, btn, led, swatch }) => {
                    const isOn = Boolean(mask & bit);
                    const isSubOpen = openPatId === id;
                    const col = (state.overlayColors && state.overlayColors[id]) || DEFAULT_OVERLAY_COLORS[id] || '#8c96a8';
                    swatch.style.backgroundColor = col;
                    btn.classList.toggle('tp-btn-latched', isOn);
                    led.classList.toggle('is-cyan', isOn);
                    applyCyanLatchStyle(btn, isOn, isSubOpen ? '0 0 0 1px #ffd166' : '');
                    if (isSubOpen) btn.style.borderColor = '#ffd166';
                });
            };

            const subTitleEl = el('span', { text: 'Pattern' }, {
                fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.5px', color: '#ffd166'
            });
            const subLinkedNote = el('span', { text: 'Linked' }, {
                fontSize: '9.5px', fontWeight: '700', color: '#80f6ff',
                backgroundColor: '#132830', border: '1px solid #2b6777', borderRadius: '3px', padding: '0 5px'
            });
            let pickerHsv = { h: 218, s: 0.17, v: 0.66 };
            const svThumb = el('div', {}, {
                position: 'absolute', width: '10px', height: '10px', borderRadius: '50%',
                border: '1.5px solid #fff', boxShadow: '0 0 0 1px #000, 0 1px 3px rgba(0,0,0,0.9)',
                transform: 'translate(-50%, -50%)', pointerEvents: 'none', left: '17%', top: '34%'
            });
            const svSquare = el('div', {}, {
                position: 'relative', width: '100%', height: '86px', borderRadius: '4px',
                backgroundColor: 'hsl(218, 100%, 50%)',
                backgroundImage: 'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
                border: '1px solid #3c4354', boxSizing: 'border-box', cursor: 'crosshair', touchAction: 'none'
            }, [svThumb]);

            const hueThumb = el('div', {}, {
                position: 'absolute', top: '50%', width: '8px', height: '13px', borderRadius: '2px',
                backgroundColor: '#fff', border: '1px solid #000', boxShadow: '0 1px 3px rgba(0,0,0,0.9)',
                transform: 'translate(-50%, -50%)', pointerEvents: 'none', left: '60%'
            });
            const hueStrip = el('div', {}, {
                position: 'relative', width: '100%', height: '10px', borderRadius: '4px',
                background: 'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)',
                border: '1px solid #3c4354', boxSizing: 'border-box', cursor: 'ew-resize', touchAction: 'none'
            }, [hueThumb]);

            const subColorPreview = el('div', {}, {
                width: '22px', height: '20px', borderRadius: '3px', backgroundColor: '#8c96a8',
                border: '1px solid rgba(255,255,255,0.45)', flexShrink: '0'
            });
            const subHexInput = el('input', { type: 'text', className: 'tp-input', value: '#8C96A8', maxLength: 7 }, {
                width: '74px', padding: '2px 6px', fontSize: '11px',
                fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace", fontWeight: '700'
            });
            const eyeDropBtn = typeof window.EyeDropper === 'function' ? el('button', {
                type: 'button', className: 'tp-btn', text: '💉', title: 'Sample color from screen'
            }, { padding: '2px 6px', fontSize: '11px', lineHeight: '1' }) : null;
            const subResetBtn = el('button', {
                type: 'button', className: 'tp-btn', text: 'Reset',
                title: 'Reset this pattern color, width, and alpha to defaults'
            }, { padding: '1px 6px', fontSize: '10px', marginLeft: 'auto' });

            const applyPatternProp = (patId, propKey, val) => {
                const targets = (isOverlayColorLinked && LINKED_PATTERN_IDS.includes(patId)) ? LINKED_PATTERN_IDS : [patId];
                for (const tid of targets) {
                    if (propKey === 'color') state.overlayColors[tid] = val;
                    else if (propKey === 'width') state.overlayWidths[tid] = val;
                    else if (propKey === 'alpha') state.overlayAlphas[tid] = val;
                    else if (propKey === 'dash') state.overlayDashes[tid] = val;
                }
                if (propKey === 'color') state.overlayColor = val;
                else if (propKey === 'width') state.overlayThickness = val;
                else if (propKey === 'alpha') state.overlayAlpha = val;

                const patObj = OVERLAY_PATTERNS.find(p => p.id === patId);
                if (patObj) {
                    const curMask = CanvasEngine.parseOverlayMask(state.overlayMode);
                    if (!(curMask & patObj.bit)) state.overlayMode = maskToOverlayMode(curMask | patObj.bit);
                }
                syncSightlineUI();
                scheduleLivePreview();
            };

            const updateInlinePickerVisuals = hex => {
                svSquare.style.backgroundColor = `hsl(${Math.round(pickerHsv.h)}, 100%, 50%)`;
                svThumb.style.left = `${(pickerHsv.s * 100).toFixed(1)}%`;
                svThumb.style.top = `${((1 - pickerHsv.v) * 100).toFixed(1)}%`;
                hueThumb.style.left = `${((pickerHsv.h / 360) * 100).toFixed(1)}%`;
                subColorPreview.style.backgroundColor = hex;
                if (document.activeElement !== subHexInput) subHexInput.value = hex.toUpperCase();
            };

            const commitInlineHsv = () => {
                const hex = hsvToHex(pickerHsv.h, pickerHsv.s, pickerHsv.v);
                updateInlinePickerVisuals(hex);
                applyPatternProp(focusedOverlayId, 'color', hex);
            };

            const bindDragPad = (padEl, onMove) => {
                let dragging = false;
                padEl.addEventListener('pointerdown', e => {
                    if (e.button !== 0) return;
                    e.preventDefault(); e.stopPropagation();
                    dragging = true;
                    padEl.setPointerCapture(e.pointerId);
                    onMove(e);
                });
                padEl.addEventListener('pointermove', e => { if (dragging) onMove(e); });
                const stop = e => {
                    if (!dragging) return;
                    if (e?.pointerId !== undefined && padEl.hasPointerCapture?.(e.pointerId)) padEl.releasePointerCapture(e.pointerId);
                    dragging = false;
                };
                padEl.addEventListener('pointerup', stop);
                padEl.addEventListener('pointercancel', stop);
            };

            bindDragPad(svSquare, e => {
                const r = svSquare.getBoundingClientRect();
                pickerHsv.s = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
                pickerHsv.v = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
                commitInlineHsv();
            });
            bindDragPad(hueStrip, e => {
                const r = hueStrip.getBoundingClientRect();
                pickerHsv.h = Math.max(0, Math.min(359.9, ((e.clientX - r.left) / Math.max(1, r.width)) * 360));
                commitInlineHsv();
            });

            subHexInput.addEventListener('change', () => {
                let raw = subHexInput.value.trim();
                if (!raw.startsWith('#')) raw = '#' + raw;
                if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
                    pickerHsv = hexToHsv(raw);
                    commitInlineHsv();
                } else {
                    const cur = (state.overlayColors && state.overlayColors[focusedOverlayId]) || '#8c96a8';
                    subHexInput.value = cur.toUpperCase();
                }
            });
            if (eyeDropBtn) {
                eyeDropBtn.addEventListener('click', async e => {
                    e.stopPropagation();
                    try {
                        const res = await new window.EyeDropper().open();
                        if (res?.sRGBHex) {
                            pickerHsv = hexToHsv(res.sRGBHex);
                            commitInlineHsv();
                        }
                    } catch (_) {}
                });
            }

            const openPatternSubPopover = (patObj, anchorEl) => {
                if (patternSubPopover.style.display !== 'none' && patternSubPopover.dataset.openPattern === patObj.id) {
                    closePatternSubPopover();
                    return;
                }
                focusedOverlayId = patObj.id;
                patternSubPopover.dataset.openPattern = patObj.id;
                patternSubPopover.style.display = 'flex';
                syncSightlineUI();
                const r = anchorEl.getBoundingClientRect();
                const popW = patternSubPopover.offsetWidth || 240;
                const popH = patternSubPopover.offsetHeight || 132;
                const top = (r.top - popH - 6 >= 8) ? (r.top - popH - 6) : Math.min(window.innerHeight - popH - 8, r.bottom + 6);
                const left = Math.max(8, Math.min(window.innerWidth - popW - 8, r.left + r.width / 2 - popW / 2));
                patternSubPopover.style.left = Math.round(left) + 'px';
                patternSubPopover.style.top = Math.round(top) + 'px';
            };

            const ovModeGrid = el('div', {}, {
                display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px'
            });
            const ovModeBtns = OVERLAY_PATTERNS.map(m => {
                const led = el('span', { className: 'tp-led-dot' });
                const swatch = el('span', {
                    'data-pat-swatch': m.id,
                    title: 'Click to customize ' + m.label + ' color, width & alpha'
                }, {
                    display: 'inline-block', width: '13px', height: '13px',
                    borderRadius: '2px', border: '1px solid rgba(255,255,255,0.65)',
                    backgroundColor: DEFAULT_OVERLAY_COLORS[m.id], flexShrink: '0',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.85)', cursor: 'pointer'
                });

                const innerRow = el('span', { className: 'tp-btn-inner' }, {
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'space-between',
                    width: '100%', gap: '4px', pointerEvents: 'auto'
                }, [
                    el('span', {}, { display: 'inline-flex', alignItems: 'center', gap: '4px', minWidth: '0', pointerEvents: 'none' }, [led, el('span', { text: m.label })]),
                    swatch
                ]);

                const b = el('button', {
                    type: 'button',
                    className: 'tp-btn',
                    title: 'Click to toggle ' + m.label + ' • Click swatch (or right-click) for Color / Width / Alpha'
                }, {
                    padding: '4px 6px', fontSize: '10.5px', fontWeight: '700', width: '100%'
                }, [innerRow]);

                swatch.addEventListener('pointerdown', e => e.stopPropagation());
                swatch.addEventListener('click', e => {
                    e.stopPropagation();
                    openPatternSubPopover(m, b);
                });

                b.addEventListener('click', () => {
                    const curMask = CanvasEngine.parseOverlayMask(state.overlayMode);
                    const nextMask = curMask ^ m.bit;
                    if (nextMask & m.bit) focusedOverlayId = m.id;
                    else if (nextMask > 0) {
                        const nextActive = OVERLAY_PATTERNS.find(p => nextMask & p.bit);
                        if (nextActive) focusedOverlayId = nextActive.id;
                    }
                    state.overlayMode = maskToOverlayMode(nextMask);
                    syncSightlineUI();
                    scheduleLivePreview();
                });
                b.addEventListener('contextmenu', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    openPatternSubPopover(m, b);
                });

                ovModeGrid.appendChild(b);
                return { id: m.id, bit: m.bit, btn: b, led, swatch };
            });

            const ovLinkLed = el('span', { className: 'tp-led-dot is-cyan' });
            const ovLinkBtn = el('button', {
                type: 'button', className: 'tp-btn tp-btn-latched',
                title: 'Link Border, Cross, Diag & Dots colors together (30° stays independent)'
            }, {
                height: '20px', padding: '0 6px', fontSize: '10px', fontWeight: '700',
                display: 'inline-flex', alignItems: 'center', gap: '4px'
            }, [ovLinkLed, el('span', { text: 'Link' })]);
            ovLinkBtn.addEventListener('click', () => {
                isOverlayColorLinked = !isOverlayColorLinked;
                if (isOverlayColorLinked) {
                    const refId = LINKED_PATTERN_IDS.includes(focusedOverlayId) ? focusedOverlayId : 'grid';
                    const sharedCol = state.overlayColors[refId] || '#8c96a8';
                    const sharedAlpha = state.overlayAlphas[refId] ?? 38;
                    const sharedWidth = state.overlayWidths[refId] ?? 1;
                    for (const lid of LINKED_PATTERN_IDS) {
                        state.overlayColors[lid] = sharedCol;
                        state.overlayAlphas[lid] = sharedAlpha;
                        state.overlayWidths[lid] = sharedWidth;
                    }
                    state.overlayAlpha = sharedAlpha;
                    state.overlayThickness = sharedWidth;
                    scheduleLivePreview();
                }
                syncSightlineUI();
            });

            const ovOutlineLed = el('span', { className: 'tp-led-dot' });
            const ovOutlineBtn = el('button', {
                type: 'button', className: 'tp-btn', title: 'Add a 1px dark contrast outline behind lines so they stay readable on any floor'
            }, {
                height: '20px', padding: '0 6px', fontSize: '10px', fontWeight: '700',
                display: 'inline-flex', alignItems: 'center', gap: '4px'
            }, [ovOutlineLed, el('span', { text: 'Outline' })]);
            ovOutlineBtn.addEventListener('click', () => {
                state.overlayOutline = !state.overlayOutline;
                if (state.overlayOutline && !CanvasEngine.parseOverlayMask(state.overlayMode)) state.overlayMode = 'grid';
                syncSightlineUI();
                scheduleLivePreview();
            });

            const ovThickFader = makeFader(0.5, 3, 0.5, 'px', () => state.overlayWidths[focusedOverlayId] ?? state.overlayThickness, v => {
                applyPatternProp(focusedOverlayId, 'width', v);
            });
            ovThickFader.track.style.minWidth = '60px';
            ovThickFader.valSpan.style.width = '40px';

            const ovAlphaFader = makeFader(5, 100, 1, '%', () => state.overlayAlphas[focusedOverlayId] ?? state.overlayAlpha, v => {
                applyPatternProp(focusedOverlayId, 'alpha', v);
            });
            ovAlphaFader.track.style.minWidth = '60px';
            ovAlphaFader.valSpan.style.width = '40px';

            const ovDashLed = el('span', { className: 'tp-led-dot' });
            const ovDashBtn = el('button', {
                type: 'button', className: 'tp-btn',
                title: 'Toggle dotted line style for this mask'
            }, {
                height: '20px', padding: '0 6px', fontSize: '10px', fontWeight: '700',
                display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: '0'
            }, [ovDashLed, el('span', { text: 'Dotted' })]);

            const ovDashFader = makeFader(5, 100, 5, '%', () => (state.overlayDashes[focusedOverlayId] || 50), v => {
                applyPatternProp(focusedOverlayId, 'dash', v);
            });
            ovDashFader.track.style.minWidth = '48px';
            ovDashFader.valSpan.style.width = '38px';

            ovDashBtn.addEventListener('click', () => {
                const isCurDotted = (state.overlayDashes[focusedOverlayId] || 0) > 0;
                applyPatternProp(focusedOverlayId, 'dash', isCurDotted ? 0 : 50);
            });

            const ovDashRow = el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [
                ovDashBtn,
                ovDashFader.track,
                ovDashFader.valSpan
            ]);

            subResetBtn.addEventListener('click', () => {
                applyPatternProp(focusedOverlayId, 'color', DEFAULT_OVERLAY_COLORS[focusedOverlayId] || '#8c96a8');
                applyPatternProp(focusedOverlayId, 'width', 1);
                applyPatternProp(focusedOverlayId, 'alpha', 38);
                applyPatternProp(focusedOverlayId, 'dash', 0);
            });

            function syncSubPopoverFields() {
                const focusedObj = OVERLAY_PATTERNS.find(p => p.id === focusedOverlayId);
                subTitleEl.textContent = (focusedObj?.label || 'Pattern') + ' Settings';
                subLinkedNote.style.display = (isOverlayColorLinked && LINKED_PATTERN_IDS.includes(focusedOverlayId)) ? 'inline-block' : 'none';
                const fCol = (state.overlayColors && state.overlayColors[focusedOverlayId]) || DEFAULT_OVERLAY_COLORS[focusedOverlayId] || '#8c96a8';
                if (hsvToHex(pickerHsv.h, pickerHsv.s, pickerHsv.v).toLowerCase() !== fCol.toLowerCase()) {
                    pickerHsv = hexToHsv(fCol);
                }
                updateInlinePickerVisuals(fCol);
                ovThickFader.sync(true);
                ovAlphaFader.sync(true);
                const isDots = focusedOverlayId === 'dots';
                ovDashRow.style.display = isDots ? 'none' : 'flex';
                const dashVal = state.overlayDashes[focusedOverlayId] || 0;
                const isDotted = dashVal > 0;
                ovDashBtn.classList.toggle('tp-btn-latched', isDotted);
                ovDashLed.classList.toggle('is-cyan', isDotted);
                ovDashBtn.style.color = isDotted ? '#80f6ff' : '#cbd5e1';
                ovDashBtn.style.backgroundColor = isDotted ? '#132830' : '';
                ovDashFader.sync(isDotted);
            }

            patternSubPopover.append(
                el('div', {}, {
                    display: 'flex', alignItems: 'center', gap: '6px',
                    borderBottom: '1px solid #2b3240', paddingBottom: '4px'
                }, [subTitleEl, subLinkedNote, subResetBtn]),
                svSquare,
                hueStrip,
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [
                    subColorPreview,
                    subHexInput,
                    eyeDropBtn
                ]),
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '7px' }, [
                    el('span', { text: 'Width:' }, { fontSize: '10.5px', color: '#9fb3c8', fontWeight: '700', width: '38px' }),
                    ovThickFader.track,
                    ovThickFader.valSpan
                ]),
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '7px' }, [
                    el('span', { text: 'Alpha:' }, { fontSize: '10.5px', color: '#9fb3c8', fontWeight: '700', width: '38px' }),
                    ovAlphaFader.track,
                    ovAlphaFader.valSpan
                ]),
                ovDashRow
            );

            sightlinePopover.append(
                el('div', {}, {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                    borderBottom: '1px solid #2b3240', paddingBottom: '5px'
                }, [
                    el('span', { text: 'SIGHTLINES' }, {
                        fontSize: '10.5px', fontWeight: '800', letterSpacing: '0.6px', color: '#80f6ff'
                    }),
                    el('div', {}, { display: 'inline-flex', alignItems: 'center', gap: '4px' }, [ovLinkBtn, ovOutlineBtn])
                ]),
                ovModeGrid
            );
            sightlineBtn.addEventListener('click', e => {
                e.stopPropagation();
                if (sightlinePopover.style.display !== 'none') {
                    closeSightlinePopover();
                    return;
                }
                syncSightlineUI();
                sightlinePopover.style.display = 'flex';
                const r = sightlineBtn.getBoundingClientRect();
                const popH = sightlinePopover.offsetHeight || 175;
                const popW = sightlinePopover.offsetWidth || 268;
                const top = (r.top - popH - 6 >= 8) ? (r.top - popH - 6) : Math.min(window.innerHeight - popH - 8, r.bottom + 6);
                const left = Math.max(8, Math.min(window.innerWidth - popW - 8, r.right - popW));
                sightlinePopover.style.left = `${left}px`;
                sightlinePopover.style.top = `${top}px`;
            });
            sightlineBtn.addEventListener('contextmenu', e => {
                e.preventDefault();
                state.overlayMode = 'none';
                closeSightlinePopover();
                syncSightlineUI();
                scheduleLivePreview();
            });

            applyBtn.addEventListener('click', () => commitCurrent(true));
            cancelBtn.addEventListener('click', async () => {
                clearCurrentDraft();
                await revertCurrent();
                close();
            });

            bar.append(
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [
                    targetHeaderCluster,
                    saveToast,
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px', marginLeft: '4px', flexShrink: '0' }, [
                        mixedEditBadge, revertOpenBtn, resetSlidersBtn, cancelBtn, applyBtn
                    ])
                ]),
                el('div', {}, { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }, [
                    hueCtl.wrap, satCtl.wrap, briCtl.wrap, conCtl.wrap
                ]),
                el('div', {}, {
                    display: 'flex', alignItems: 'center', gap: '8px',
                    padding: '5px 8px', borderRadius: '5px',
                    backgroundColor: '#1a2029',
                    backgroundImage: 'linear-gradient(160deg, #222936 0%, #171c24 100%)',
                    borderTop: '1px solid #485b69', borderLeft: '1px solid #3b4b57',
                    borderRight: '1px solid #090b0f', borderBottom: '1.5px solid #07090c',
                    boxShadow: '1px 2px 5px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.12)'
                }, [
                    tintToggle.btn,
                    tintSwatchWell,
                    tintFader.track,
                    tintFader.valSpan,
                    el('div', {}, { width: '1px', height: '18px', backgroundColor: '#2d3542', margin: '0 2px', flexShrink: '0' }),
                    maskToggle.btn,
                    maskRadInput.track,
                    maskRadInput.valSpan,
                    sightlineBtn,
                    frameScopeWrap
                ])
            );

            return {
                bar,
                bay: bayWrap,
                get isToolMode() { return isToolMode || Boolean(activeTarget); },
                get isArmed() { return isToolMode && !activeTarget; },
                get isEditing() { return Boolean(activeTarget); },
                get activeInfo() {
                    if (!activeTarget) return null;
                    return activeTarget.kind === 'cells'
                        ? { kind: 'cells', title: activeTarget.title, cells: getScopedCells(), unmodifiedComposite: activeTarget.unmodifiedComposite, initialComposite: activeTarget.initialComposite, mixedCells: activeTarget.mixedCells || [], scopePulse: scopePulseActive }
                    : { kind: 'extra', title: activeTarget.title, items: activeTarget.items, extraSnapshots: activeTarget.extraSnapshots, initialUrls: activeTarget.initialUrls, files: new Set(activeTarget.items.map(it => it.file)), mixedFiles: activeTarget.mixedFiles || new Set(), frameScope: state.frameScope || 'all', scopePulse: scopePulseActive };
                },
                setToolMode(val) {
                    if (val && StampMode.isActive) StampMode.exit();
                    isToolMode = Boolean(val);
                    syncToolButtonStyle();
                    if (!isToolMode && activeTarget) {
                        commitCurrent(true);
                    }
                },
                syncCursors: syncToolButtonStyle,
                openForTarget,
                commit: () => commitCurrent(true),
                async cancel() {
                    clearCurrentDraft();
                    await revertCurrent();
                    close();
                },
                close,
                destroy() {
                    closeMixedPopover();
                    mixedPopover.remove();
                    closeTintPopover();
                    tintPopover.remove();
                    document.removeEventListener('pointerdown', onDocClickCloseTint, true);
                    closeSightlinePopover();
                    patternSubPopover.remove();
                    sightlinePopover.remove();
                    if (brushAnimTimer) { clearInterval(brushAnimTimer); brushAnimTimer = null; }
                    document.removeEventListener('click', onDocClickCloseMixed);
                    document.removeEventListener('pointerdown', onDocClickCloseSightline, true);
                    window.removeEventListener('beforeunload', onBeforeUnloadFlush);
                }
            };
        })();

        const StampMode = (() => {
            let source = null;
            let sourceComposite = null;
            let sourceExtrasMap = new Map();
            let pressStage = 0;
            let pressResetTimer = null;
            let pressRecoilTimer = null;
            let renderSeq = 0;
            let lastSource = null;

            let drawerWidth = 310;
            try {
                const w = Number(localStorage.getItem(Config.STAMP_DRAWER_WIDTH_KEY));
                if (Number.isFinite(w) && w >= 220 && w <= 660) drawerWidth = w;
            } catch (_) {}

            let drawerOffsetY = 0;
            try {
                const y = Number(localStorage.getItem(Config.STAMP_DRAWER_TOP_KEY));
                if (Number.isFinite(y)) drawerOffsetY = y;
            } catch (_) {}

            const makeStampCursor = (fillHex, stage = 0) => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                let svg;
                if (stage === 1) {
                    svg = '<svg xmlns="' + ns + '" width="26" height="26" viewBox="0 0 16 16"><rect x="1.5" y="4.5" width="10" height="10" fill="#000"/><rect x="2" y="5" width="9" height="9" fill="#ffffff"/><rect x="3.5" y="6.5" width="6" height="6" fill="' + fillHex + '"/></svg>';
                } else if (stage === 2) {
                    svg = '<svg xmlns="' + ns + '" width="26" height="26" viewBox="0 0 16 16"><g transform="rotate(90 8 8)"><path d="M3.5 3.5h7v7h-7v-7zm7 2.5h3.5v8H6v-3.5h2V12h4V8h-1.5V6z" fill="#000" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 3.5h7v7h-7v-7zm7 2.5h3.5v8H6v-3.5h2V12h4V8h-1.5V6z" fill="' + fillHex + '"/></g></svg>';
                } else {
                    svg = '<svg xmlns="' + ns + '" width="26" height="26" viewBox="0 0 16 16"><g transform="rotate(90 8 8)"><path d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z" fill="#000" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/><path d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z" fill="' + fillHex + '"/></g></svg>';
                }
                return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '") 7 17, crosshair';
            };

            const pulsePress = () => {
                if (pressResetTimer) clearTimeout(pressResetTimer);
                if (pressRecoilTimer) clearTimeout(pressRecoilTimer);
                pressStage = 1;
                RecolorBar.syncCursors();

                pressRecoilTimer = setTimeout(() => {
                    pressStage = 2;
                    RecolorBar.syncCursors();
                    pressResetTimer = setTimeout(() => {
                        pressStage = 0;
                        RecolorBar.syncCursors();
                    }, 75);
                }, 80);
            };

            const stampModePill = el('span', { text: 'CLONE' }, {
                fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
                fontSize: '9.5px',
                fontWeight: '800',
                letterSpacing: '0.6px',
                color: '#0e1a11',
                backgroundColor: '#7ee87e',
                borderRadius: '3px',
                padding: '1.5px 5px',
                flexShrink: '0',
                boxShadow: '0 0 6px rgba(126, 232, 126, 0.5)'
            });
            const drawerTitle = el('strong', { text: 'Stamp Source' }, {
                fontSize: '12px', color: '#8ce68c', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1', minWidth: '0'
            });
            const changeBtn = el('button', { type: 'button', className: 'tp-btn', text: 'Change...' }, { padding: '2px 7px', fontSize: '11px', flexShrink: '0' });
            const doneBtn = el('button', { type: 'button', className: 'tp-btn tp-btn-green', text: 'Done' }, { padding: '2px 8px', fontSize: '11px', flexShrink: '0' });

            const drawerHeader = el('div', {
                title: 'Drag vertically to slide Clone Reference Tray along the workshop edge'
            }, {
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                borderBottom: '1px solid #2e4a32', paddingBottom: '6px',
                cursor: 'ns-resize', userSelect: 'none', touchAction: 'none'
            }, [stampModePill, drawerTitle, changeBtn, doneBtn]);

            let headerSlideDrag = null;
            drawerHeader.addEventListener('pointerdown', e => {
                if (e.button !== 0 || e.target.closest('button')) return;
                e.preventDefault();
                e.stopPropagation();
                headerSlideDrag = { startY: e.clientY, startOffset: drawerOffsetY };
                drawerHeader.style.cursor = 'grabbing';
                drawerHeader.setPointerCapture(e.pointerId);
            });
            drawerHeader.addEventListener('pointermove', e => {
                if (!headerSlideDrag) return;
                applyDrawerPosition(drawerWidth, headerSlideDrag.startOffset + (e.clientY - headerSlideDrag.startY));
            });
            const endHeaderSlide = e => {
                if (!headerSlideDrag) return;
                if (e && e.pointerId !== undefined && drawerHeader.hasPointerCapture && drawerHeader.hasPointerCapture(e.pointerId)) {
                    drawerHeader.releasePointerCapture(e.pointerId);
                }
                headerSlideDrag = null;
                drawerHeader.style.cursor = 'ns-resize';
                try { localStorage.setItem(Config.STAMP_DRAWER_TOP_KEY, String(drawerOffsetY)); } catch (_) {}
            };
            drawerHeader.addEventListener('pointerup', endHeaderSlide);
            drawerHeader.addEventListener('pointercancel', endHeaderSlide);

            const refCanvas = el('canvas', { width: Config.COLS * Config.TILE_SIZE, height: Config.ROWS * Config.TILE_SIZE }, {
                display: 'block', width: '100%', height: 'auto', imageRendering: 'pixelated'
            });
            const refCtx = refCanvas.getContext('2d');

            const refCanvasWrap = el('div', {}, {
                border: '1px solid #3c5c40', borderRadius: '4px', overflow: 'hidden',
                backgroundColor: '#121212', lineHeight: '0',
                boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.75)'
            }, [refCanvas]);

            const refExtrasGrid = el('div', {}, {
                display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '4px'
            });

            const drawerHint = el('div', {
                text: 'Drag top/bottom rail tabs to slide • Drag outer edges to resize'
            }, {
                fontSize: '10px', color: '#9eb8a2', textAlign: 'center', lineHeight: '1.3'
            });

            const makeRailTab = isTop => {
                const arrow = el('span', { text: isTop ? '▲' : '▼' }, {
                    fontSize: '8px', lineHeight: '1', color: '#8ce68c', pointerEvents: 'none'
                });
                const gripDots = el('span', { text: '•••' }, {
                    fontSize: '8px', letterSpacing: '1px', lineHeight: '1', color: '#6b9c71', pointerEvents: 'none'
                });
                const tab = el('div', {
                    title: 'Drag vertically to slide Clone Reference Tray along the workshop edge'
                }, {
                    position: 'absolute',
                    left: '3px',
                    ...(isTop ? { top: '-15px', borderRadius: '0 6px 0 0', borderBottom: 'none' } : { bottom: '-15px', borderRadius: '0 0 6px 0', borderTop: 'none' }),
                    width: '38px',
                    height: '15px',
                    backgroundColor: '#1d2920',
                    backgroundImage: 'linear-gradient(180deg, #27382b 0%, #17211a 100%)',
                    border: '1px solid #4c8c44',
                    boxShadow: isTop
                    ? '0 -2px 6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(160, 255, 165, 0.2)'
                    : '0 3px 6px rgba(0, 0, 0, 0.75), inset 0 -1px 0 rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '3px',
                    cursor: 'ns-resize',
                    zIndex: '12',
                    userSelect: 'none',
                    touchAction: 'none'
                }, [arrow, gripDots]);

                tab.addEventListener('mouseenter', () => {
                    arrow.style.color = '#ffd700';
                    tab.style.borderColor = '#7ee87e';
                });
                tab.addEventListener('mouseleave', () => {
                    arrow.style.color = '#8ce68c';
                    tab.style.borderColor = '#4c8c44';
                });

                let slideDrag = null;
                tab.addEventListener('pointerdown', e => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    slideDrag = { startY: e.clientY, startOffset: drawerOffsetY };
                    tab.style.cursor = 'grabbing';
                    tab.setPointerCapture(e.pointerId);
                });
                tab.addEventListener('pointermove', e => {
                    if (!slideDrag) return;
                    applyDrawerPosition(drawerWidth, slideDrag.startOffset + (e.clientY - slideDrag.startY));
                });
                const endSlide = e => {
                    if (!slideDrag) return;
                    if (e && e.pointerId !== undefined && tab.hasPointerCapture && tab.hasPointerCapture(e.pointerId)) {
                        tab.releasePointerCapture(e.pointerId);
                    }
                    slideDrag = null;
                    tab.style.cursor = 'ns-resize';
                    try { localStorage.setItem(Config.STAMP_DRAWER_TOP_KEY, String(drawerOffsetY)); } catch (_) {}
                };
                tab.addEventListener('pointerup', endSlide);
                tab.addEventListener('pointercancel', endSlide);
                return tab;
            };

            const topRailTab = makeRailTab(true);
            const bottomRailTab = makeRailTab(false);

            const drawerBody = el('div', { className: 'tp-metal-grain' }, {
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                width: drawerWidth + 'px',
                backgroundColor: '#1a241c',
                backgroundImage: 'linear-gradient(168deg, #27382b 0%, #1b261e 48%, #121a14 100%)',
                borderTop: '2px solid #75bd6c',
                borderRight: '3px solid #356330',
                borderBottom: '3px solid #0e1710',
                borderLeft: 'none',
                borderRadius: '0 11px 11px 0',
                padding: '10px 13px 10px 15px',
                boxShadow: [
                    'inset 12px 0 18px -8px rgba(0, 0, 0, 0.94)',
                    'inset 0 1px 1px rgba(195, 255, 200, 0.28)',
                    'inset -1px -2px 2px rgba(0, 0, 0, 0.8)',
                    'inset 0 0 0 2px rgba(16, 24, 18, 0.65)',
                    '14px 18px 38px rgba(0, 0, 0, 0.9)',
                    '0 4px 10px rgba(0, 0, 0, 0.7)'
                ].join(', '),
                boxSizing: 'border-box',
                flexShrink: '0',
                transform: 'translateX(-100%)',
                transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
            }, [topRailTab, bottomRailTab, drawerHeader, refCanvasWrap, refExtrasGrid, drawerHint]);

            const drawerWrap = el('div', {}, {
                position: 'absolute',
                left: '100%',
                top: '50%',
                transform: 'translateY(calc(-50% + ' + drawerOffsetY + 'px))',
                marginLeft: '-3px',
                overflow: 'hidden',
                padding: '22px 18px 24px 0',
                pointerEvents: 'none',
                zIndex: '4',
                maxWidth: '0px',
                opacity: '0',
                transition: 'max-width 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease'
            }, [drawerBody]);
            let conduitActivity = 0.06; // 0..1 ambient signal level (0.04-0.10 idle, 0.6-1.0 burst)
            let conduitBurstUntil = 0;
            let conduitFill = 0; // 0..1 progressive power fill from Clone button (0) to tablet dock (1)
            let conduitFillStartTs = 0;
            let conduitRaf = null;
            const conduitMotes = Array.from({ length: 14 }, (_, idx) => ({
                t: (idx / 14),
                dir: -1,
                speed: 0.11 + (idx % 4) * 0.032,
                phase: idx * 1.9,
                size: 0.75 + (idx % 3) * 0.2
            }));
            const conduitPackets = []; // { t, dir, speed, alpha }

            const conduitCanvas = el('canvas', { id: 'tp-stamp-wire-svg' }, {
                position: 'fixed',
                inset: '0',
                width: '100vw',
                height: '100vh',
                pointerEvents: 'none',
                zIndex: '6'
            });
            const cCtx = conduitCanvas.getContext('2d');

            let smoothedYDock = null;

            const getConduitPoints = (dt = 0) => {
                if (typeof stampToolBtn === 'undefined' || !stampToolBtn.isConnected || !modalBevelShell.isConnected) return null;
                const btnR = stampToolBtn.getBoundingClientRect();
                const shellR = modalBevelShell.getBoundingClientRect();
                const faceR = modal.getBoundingClientRect();
                const deckR = topBar.getBoundingClientRect();
                const bodyR = drawerBody.getBoundingClientRect();
                if (!btnR.width || !shellR.width || !faceR.width || !deckR.width) return null;

                const xStart = Math.round(btnR.left + btnR.width * 0.5);
                const yStart = Math.round(btnR.top);
                const yChannel = yStart - 10;
                const deckRight = Math.round(deckR.right - 1);
                const xLower = Math.round(faceR.right + (shellR.right - faceR.right) * 0.52);
                const yLowerChannel = yChannel + 9;

                const parkedY = Math.max(yLowerChannel + 88, Math.round(shellR.top + 208));
                const activeY = bodyR.height
                ? Math.round(Math.max(yLowerChannel + 14, Math.min(shellR.bottom - 18, bodyR.top + 26)))
                : parkedY;
                const targetY = source ? activeY : parkedY;

                if (smoothedYDock === null || dt <= 0) {
                    smoothedYDock = targetY;
                } else {
                    const diff = targetY - smoothedYDock;
                    if (Math.abs(diff) < 0.5) {
                        smoothedYDock = targetY;
                    } else {
                        smoothedYDock += diff * Math.min(1, dt * 14);
                    }
                }
                const yDock = Math.round(smoothedYDock);

                return {
                    deckRight,
                    xLower,
                    yChannel,
                    yLowerChannel,
                    isSettled: Math.abs(targetY - smoothedYDock) < 0.5,
                    pts: [
                        { x: xStart, y: yStart },
                        { x: xStart, y: yChannel },
                        { x: deckRight, y: yChannel },
                        // Hidden Z-axis drop inside the cliff wall (occluded between deckRight and xLower)
                        { x: xLower, y: yLowerChannel },
                        { x: xLower, y: yDock },
                        { x: Math.round(shellR.right), y: yDock }
                    ]
                };
            };

            const samplePolyline = (pts, segLens, totalLen, u) => {
                const targetDist = Math.max(0, Math.min(1, u)) * totalLen;
                let acc = 0;
                for (let i = 0; i < segLens.length; i++) {
                    const len = segLens[i];
                    if (acc + len >= targetDist || i === segLens.length - 1) {
                        const localT = len > 0 ? (targetDist - acc) / len : 0;
                        return {
                            x: pts[i].x + (pts[i + 1].x - pts[i].x) * localT,
                            y: pts[i].y + (pts[i + 1].y - pts[i].y) * localT
                        };
                    }
                    acc += len;
                }
                return pts[0];
            };

            const triggerConduitPulse = (direction = 'to-tablet', intensity = 0.85) => {
                conduitActivity = Math.max(conduitActivity, intensity);
                conduitBurstUntil = performance.now() + 750;
                conduitPackets.push({
                    t: direction === 'to-tablet' ? 0 : 1,
                    dir: direction === 'to-tablet' ? 1 : -1,
                    speed: 1.55 + Math.random() * 0.45,
                    alpha: 1.0
                });
                ensureConduitLoop();
            };

            let lastConduitTs = performance.now();
            const renderConduit = now => {
                if (!conduitCanvas.isConnected) {
                    conduitRaf = null;
                    return;
                }
                const dt = Math.min(0.05, Math.max(0, (now - lastConduitTs) / 1000));
                lastConduitTs = now;

                const dpr = window.devicePixelRatio || 1;
                const w = window.innerWidth;
                const h = window.innerHeight;
                if (conduitCanvas.width !== Math.round(w * dpr) || conduitCanvas.height !== Math.round(h * dpr)) {
                    conduitCanvas.width = Math.round(w * dpr);
                    conduitCanvas.height = Math.round(h * dpr);
                }
                cCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
                cCtx.clearRect(0, 0, w, h);

                const geom = getConduitPoints(dt);
                if (!geom) return;
                const { pts, deckRight, xLower, yChannel, yLowerChannel, isSettled } = geom;
                renderConduit._isSettled = isSettled;

                const isActive = Boolean(source);
                if (isActive) {
                    if (now < conduitFillStartTs) {
                        conduitFill = 0;
                    } else if (conduitFill < 1) {
                        conduitFill = Math.min(1, conduitFill + dt * 4.6); // ~215ms crisp fill sweep
                    }
                } else if (conduitFill > 0) {
                    conduitFill = Math.max(0, conduitFill - dt * 5.4); // ~185ms smooth retraction back into workshop
                }
                const isLit = conduitFill > 0.005;

                const baseTarget = isActive ? (0.44 + 0.08 * Math.sin(now / 850)) : 0.0;
                if (now > conduitBurstUntil) {
                    conduitActivity += (baseTarget - conduitActivity) * Math.min(1, dt * 4.5);
                }

                const startPt = pts[0];
                const endPt = pts[pts.length - 1];

                const taps = [];
                const collectTap = (btnEl, tapActive) => {
                    if (!btnEl || !btnEl.isConnected) return;
                    const r = btnEl.getBoundingClientRect();
                    const ix = Math.round(r.left + r.width * 0.5);
                    const iy = Math.round(r.top);
                    if (ix > startPt.x + 14 && ix < deckRight - 10 && iy > yChannel) {
                        taps.push({ x: ix, y: iy, active: Boolean(tapActive) });
                    }
                };
                const lightBtnEl = typeof bgButtons !== 'undefined' ? bgButtons.at(2)?.btn : null;
                collectTap(lightBtnEl, false);
                collectTap(typeof inspectToolBtn !== 'undefined' ? inspectToolBtn : null, typeof isInspectMode !== 'undefined' && isInspectMode);
                collectTap(typeof previewToggleBtn !== 'undefined' ? previewToggleBtn : null, typeof isPreviewOpen !== 'undefined' && isPreviewOpen);
                collectTap(typeof applyExportBtn !== 'undefined' ? applyExportBtn : null, false);

                cCtx.save();
                cCtx.beginPath();
                cCtx.rect(0, 0, deckRight, startPt.y + 14);
                cCtx.rect(xLower - 4, yLowerChannel - 1, w - (xLower - 4), h - (yLowerChannel - 1));
                if (typeof isBaseMenuOpen !== 'undefined' && isBaseMenuOpen && baseMenu.isConnected) {
                    const mr = baseMenu.getBoundingClientRect();
                    if (mr.width > 0 && mr.height > 0) {
                        cCtx.rect(mr.left, mr.top, mr.width, mr.height);
                    }
                }
                cCtx.clip('evenodd');

                const traceAllPaths = () => {
                    cCtx.beginPath();
                    pts.forEach((p, i) => (i === 0 ? cCtx.moveTo(p.x, p.y) : cCtx.lineTo(p.x, p.y)));
                    taps.forEach(t => {
                        cCtx.moveTo(t.x, yChannel);
                        cCtx.lineTo(t.x, t.y);
                    });
                };

                cCtx.lineCap = 'butt';
                cCtx.lineJoin = 'miter';
                cCtx.miterLimit = 3;

                // Pass 1: Unified upper-left recess shadows across main channel + all T-taps
                cCtx.save();
                cCtx.translate(-1.35, -1.55);
                traceAllPaths();
                cCtx.strokeStyle = '#181b22';
                cCtx.lineWidth = 5.6;
                cCtx.stroke();
                cCtx.translate(-0.7, -0.75);
                traceAllPaths();
                cCtx.strokeStyle = 'rgba(22, 25, 32, 0.85)';
                cCtx.lineWidth = 4.6;
                cCtx.stroke();
                cCtx.restore();

                const segLens = [];
                let totalLen = 0;
                for (let i = 0; i < pts.length - 1; i++) {
                    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
                    segLens.push(l);
                    totalLen += l;
                }
                const traceFilledPath = maxU => {
                    cCtx.beginPath();
                    if (maxU <= 0 || totalLen <= 1) return;
                    const targetDist = Math.min(1, maxU) * totalLen;
                    let acc = 0;
                    cCtx.moveTo(pts[0].x, pts[0].y);
                    for (let i = 0; i < segLens.length; i++) {
                        const len = segLens[i];
                        if (acc + len <= targetDist) {
                            cCtx.lineTo(pts[i + 1].x, pts[i + 1].y);
                            acc += len;
                        } else {
                            const frac = len > 0 ? (targetDist - acc) / len : 0;
                            cCtx.lineTo(
                                pts[i].x + (pts[i + 1].x - pts[i].x) * frac,
                                pts[i].y + (pts[i + 1].y - pts[i].y) * frac
                            );
                            break;
                        }
                    }
                };

                // Pass 2: Outer machined rim
                traceAllPaths();
                cCtx.strokeStyle = isLit
                    ? `rgba(105, 240, 122, ${((0.20 + conduitActivity * 0.24) * conduitFill).toFixed(3)})`
                    : 'rgba(255, 255, 255, 0.16)';
                cCtx.lineWidth = 7.0;
                cCtx.stroke();

                // Pass 3: Channel bevel wall
                traceAllPaths();
                cCtx.strokeStyle = '#181b22';
                cCtx.lineWidth = 5.6;
                cCtx.stroke();

                // Pass 4: Deep channel interior (cleanly merges all T-junctions with zero overlap seams)
                traceAllPaths();
                cCtx.strokeStyle = '#07080b';
                cCtx.lineWidth = 4.6;
                cCtx.stroke();

                // Pass 5: Active main conduit progressive double-bloom glow
                if (isLit) {
                    cCtx.save();
                    traceFilledPath(conduitFill);
                    cCtx.strokeStyle = `rgba(46, 230, 74, ${(0.55 + conduitActivity * 0.35).toFixed(3)})`;
                    cCtx.shadowColor = '#2ee64a';
                    cCtx.shadowBlur = 14 + conduitActivity * 10;
                    cCtx.lineWidth = 3.6;
                    cCtx.stroke();

                    cCtx.strokeStyle = 'rgba(130, 255, 150, 0.85)';
                    cCtx.shadowColor = '#7ee87e';
                    cCtx.shadowBlur = 6 + conduitActivity * 5;
                    cCtx.lineWidth = 2.6;
                    cCtx.stroke();
                    cCtx.restore();
                }

                // Pass 6: Base unlit filament + progressive white-hot mint fill core
                cCtx.beginPath();
                pts.forEach((p, i) => (i === 0 ? cCtx.moveTo(p.x, p.y) : cCtx.lineTo(p.x, p.y)));
                cCtx.strokeStyle = 'rgba(98, 168, 112, 0.68)';
                cCtx.lineWidth = 1.4;
                cCtx.stroke();

                if (isLit) {
                    const filamentAlpha = 0.94 + conduitActivity * 0.06;
                    traceFilledPath(conduitFill);
                    cCtx.strokeStyle = `rgba(225, 255, 230, ${filamentAlpha.toFixed(3)})`;
                    cCtx.lineWidth = 2.1;
                    cCtx.stroke();
                }

                taps.forEach(t => {
                    cCtx.beginPath();
                    cCtx.moveTo(t.x, yChannel);
                    cCtx.lineTo(t.x, t.y);
                    cCtx.strokeStyle = t.active ? 'rgba(255, 224, 115, 0.92)' : 'rgba(150, 134, 88, 0.62)';
                    cCtx.lineWidth = t.active ? 1.6 : 1.4;
                    cCtx.stroke();
                });

                // Pass 7: Terminal nodes (Green on Clone, Amber on active Inspect/Preview)
                const terminals = [
                    { x: startPt.x, y: startPt.y, active: isActive, isClone: true },
                    ...taps.map(t => ({ ...t, isClone: false }))
                ];
                terminals.forEach(term => {
                    if (term.active) {
                        const spill = cCtx.createRadialGradient(term.x, term.y, 0, term.x, term.y, 11);
                        if (term.isClone) {
                            spill.addColorStop(0, 'rgba(105, 240, 122, 0.78)');
                            spill.addColorStop(1, 'rgba(46, 230, 74, 0)');
                        } else {
                            spill.addColorStop(0, 'rgba(255, 210, 90, 0.65)');
                            spill.addColorStop(1, 'rgba(255, 180, 40, 0)');
                        }
                        cCtx.fillStyle = spill;
                        cCtx.beginPath();
                        cCtx.arc(term.x, term.y, 11, 0, Math.PI * 2);
                        cCtx.fill();
                    }
                    cCtx.fillStyle = term.active
                        ? (term.isClone ? '#b8ffbf' : '#ffe073')
                    : (term.isClone ? '#4a8557' : '#857348');
                    cCtx.beginPath();
                    cCtx.arc(term.x, term.y, term.active ? 2.5 : 2.0, 0, Math.PI * 2);
                    cCtx.fill();
                });

                // Pass 8: Side tablet dock connector (ignites as conduitFill reaches the dock)
                const dockLit = isActive && conduitFill >= 0.92;
                cCtx.fillStyle = '#141816';
                cCtx.fillRect(endPt.x - 3, endPt.y - 4.5, 6, 9);
                cCtx.strokeStyle = dockLit ? '#7ee87e' : '#3a423d';
                cCtx.lineWidth = 1;
                cCtx.strokeRect(endPt.x - 3, endPt.y - 4.5, 6, 9);
                if (dockLit) {
                    const dockSpill = cCtx.createRadialGradient(endPt.x + 1, endPt.y, 0, endPt.x + 1, endPt.y, 14);
                    dockSpill.addColorStop(0, `rgba(126, 232, 126, ${(0.55 + conduitActivity * 0.35).toFixed(3)})`);
                    dockSpill.addColorStop(0.5, 'rgba(255, 200, 70, 0.25)');
                    dockSpill.addColorStop(1, 'rgba(126, 232, 126, 0)');
                    cCtx.fillStyle = dockSpill;
                    cCtx.beginPath();
                    cCtx.arc(endPt.x + 1, endPt.y, 14, 0, Math.PI * 2);
                    cCtx.fill();
                }

                if (totalLen <= 1) {
                    cCtx.restore();
                    return;
                }

                const packetPositions = [];
                if (isActive && conduitActivity > 0.01) {
                    const visibleCount = Math.max(6, Math.round(conduitMotes.length * Math.min(1, 0.35 + conduitActivity * 0.75)));
                    for (let i = 0; i < visibleCount; i++) {
                        const m = conduitMotes[i];
                        m.t = (m.t + m.dir * m.speed * (0.7 + conduitActivity * 0.85) * dt + 1) % 1;
                        const fade = 0.55 + 0.45 * Math.sin(now / 420 + m.phase);
                        const edgeFade = Math.sin(m.t * Math.PI);
                        const alpha = fade * edgeFade * (0.42 + conduitActivity * 0.45);
                        if (alpha <= 0.03) continue;
                        const pos = samplePolyline(pts, segLens, totalLen, m.t);
                        const r = m.size * 1.65;
                        const grad = cCtx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r);
                        grad.addColorStop(0, `rgba(235, 255, 238, ${alpha.toFixed(3)})`);
                        grad.addColorStop(0.55, `rgba(72, 240, 96, ${(alpha * 0.65).toFixed(3)})`);
                        grad.addColorStop(1, 'rgba(46, 230, 74, 0)');
                        cCtx.fillStyle = grad;
                        cCtx.beginPath();
                        cCtx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
                        cCtx.fill();
                    }
                }

                for (let i = conduitPackets.length - 1; i >= 0; i--) {
                    const pkt = conduitPackets[i];
                    pkt.t += pkt.dir * pkt.speed * dt;
                    if (pkt.t < 0 || pkt.t > 1) {
                        conduitPackets.splice(i, 1);
                        continue;
                    }
                    const pos = samplePolyline(pts, segLens, totalLen, pkt.t);
                    packetPositions.push(pos);
                    const core = cCtx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 3.2);
                    core.addColorStop(0, 'rgba(245, 255, 248, 0.98)');
                    core.addColorStop(0.55, 'rgba(92, 245, 114, 0.82)');
                    core.addColorStop(1, 'rgba(46, 230, 74, 0)');
                    cCtx.fillStyle = core;
                    cCtx.beginPath();
                    cCtx.arc(pos.x, pos.y, 3.2, 0, Math.PI * 2);
                    cCtx.fill();
                }
                cCtx.restore();

                // Soft local panel illumination as burst packets travel past the deck
                for (const pos of packetPositions) {
                    const spill = cCtx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, 16);
                    spill.addColorStop(0, 'rgba(72, 240, 96, 0.24)');
                    spill.addColorStop(0.5, 'rgba(46, 230, 74, 0.08)');
                    spill.addColorStop(1, 'rgba(46, 230, 74, 0)');
                    cCtx.fillStyle = spill;
                    cCtx.beginPath();
                    cCtx.arc(pos.x, pos.y, 16, 0, Math.PI * 2);
                    cCtx.fill();
                }
            };

            let conduitTrackUntil = 0;

            const ensureConduitLoop = (trackMs = 0) => {
                if (trackMs > 0) conduitTrackUntil = Math.max(conduitTrackUntil, performance.now() + trackMs);
                if (conduitRaf !== null) return;
                lastConduitTs = performance.now();
                const step = now => {
                    renderConduit(now);
                    if (conduitCanvas.isConnected && (Boolean(source) || conduitFill > 0 || conduitPackets.length > 0 || !renderConduit._isSettled || now < conduitTrackUntil)) {
                        conduitRaf = requestAnimationFrame(step);
                    } else {
                        conduitRaf = null;
                        if (conduitCanvas.isConnected) renderConduit(performance.now());
                    }
                };
                conduitRaf = requestAnimationFrame(step);
            };

            const stampLayoutSpacer = el('div', {}, {
                width: '0px',
                minWidth: '0px',
                height: '1px',
                flexShrink: '0',
                pointerEvents: 'none',
                transition: 'width 0.28s cubic-bezier(0.22, 1, 0.36, 1), min-width 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
            });

            const setSpacerWidth = px => {
                const val = px + 'px';
                stampLayoutSpacer.style.width = val;
                stampLayoutSpacer.style.minWidth = val;
            };

            const applyDrawerPosition = (nextW, nextOffsetY) => {
                const maxAllowedW = isPreviewOpen
                ? Math.max(310, Math.min(560, Math.round(window.innerWidth * 0.45)))
                : Math.max(260, Math.min(680, window.innerWidth - 710));
                drawerWidth = Math.max(220, Math.min(maxAllowedW, Math.round(nextW)));
                drawerBody.style.width = drawerWidth + 'px';
                if (source) {
                    drawerWrap.style.maxWidth = (drawerWidth + 24) + 'px';
                    if (!isPreviewOpen && !(typeof isInspectMode !== 'undefined' && isInspectMode)) {
                        const baseAssemblyW = modalBevelShell.getBoundingClientRect().width || 692;
                        const soloMaxSpacer = Math.max(0, window.innerWidth - baseAssemblyW - 36);
                        setSpacerWidth(Math.min(soloMaxSpacer, drawerWidth));
                    }
                }

                const parentEl = drawerWrap.parentElement;
                const parentH = parentEl ? parentEl.getBoundingClientRect().height : 620;
                const bodyH = drawerBody.getBoundingClientRect().height || 310;
                const maxTravel = Math.max(0, Math.round((parentH - bodyH) / 2) - 4);
                drawerOffsetY = Math.max(-maxTravel, Math.min(maxTravel, Math.round(nextOffsetY)));
                drawerWrap.style.transform = 'translateY(calc(-50% + ' + drawerOffsetY + 'px))';
            };

            const ASPECT_RATIO = 11 / 16;
            const resizeSpecs = [
                { dir: 'e',  cursor: 'ew-resize',   z: '20', st: { top: '16px', right: '-6px', bottom: '16px', width: '14px' } },
                { dir: 'n',  cursor: 'ns-resize',   z: '20', st: { top: '-6px', left: '44px', right: '16px', height: '12px' } },
                { dir: 's',  cursor: 'ns-resize',   z: '20', st: { bottom: '-6px', left: '44px', right: '16px', height: '12px' } },
                { dir: 'ne', cursor: 'nesw-resize', z: '25', st: { top: '-6px', right: '-6px', width: '24px', height: '24px' } },
                { dir: 'se', cursor: 'nwse-resize', z: '25', st: { bottom: '-6px', right: '-6px', width: '24px', height: '24px' } }
            ];

            resizeSpecs.forEach(({ dir, cursor, z, st }) => {
                const isCorner = dir === 'ne' || dir === 'se';
                const handle = el('div', { title: 'Drag to resize Clone Reference Tray' }, {
                    position: 'absolute', cursor, zIndex: z, touchAction: 'none', ...st
                }, isCorner ? [
                    el('div', {}, {
                        position: 'absolute',
                        right: '11px',
                        ...(dir === 'se' ? { bottom: '11px', borderBottom: '2px solid #7ee87e', borderRight: '2px solid #7ee87e', borderRadius: '0 0 3px 0' } : { top: '11px', borderTop: '2px solid #7ee87e', borderRight: '2px solid #7ee87e', borderRadius: '0 3px 0 0' }),
                        width: '7px',
                        height: '7px',
                        opacity: '0.9',
                        pointerEvents: 'none'
                    })
                ] : []);

                let activeResize = null;

                handle.addEventListener('pointerdown', e => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    e.stopPropagation();

                    activeResize = {
                        pointerId: e.pointerId,
                        startX: e.clientX,
                        startY: e.clientY,
                        startW: drawerWidth,
                        startOffset: drawerOffsetY
                    };
                    handle.setPointerCapture?.(e.pointerId);
                    stampLayoutSpacer.style.transition = 'none';
                    drawerWrap.style.transition = 'none';
                    drawerBody.style.transition = 'none';
                    document.body.style.cursor = cursor;
                });

                handle.addEventListener('pointermove', ev => {
                    if (!activeResize) return;
                    ev.stopPropagation();
                    const dx = ev.clientX - activeResize.startX;
                    const dy = ev.clientY - activeResize.startY;
                    let deltaW = 0;

                    if (dir === 'e') {
                        deltaW = dx;
                    } else if (dir === 'n') {
                        deltaW = -dy / ASPECT_RATIO;
                    } else if (dir === 's') {
                        deltaW = dy / ASPECT_RATIO;
                    } else if (dir === 'ne') {
                        deltaW = (dx + (-dy / ASPECT_RATIO)) * 0.5;
                    } else if (dir === 'se') {
                        deltaW = (dx + (dy / ASPECT_RATIO)) * 0.5;
                    }

                    const nextW = activeResize.startW + deltaW;
                    const actualDeltaH = (nextW - activeResize.startW) * ASPECT_RATIO;
                    const offsetShift = dir.includes('n') ? (-actualDeltaH / 2) : (dir.includes('s') ? (actualDeltaH / 2) : 0);
                    applyDrawerPosition(nextW, activeResize.startOffset + offsetShift);
                    StampMode.redrawConduit();
                });

                const finishResize = ev => {
                    if (!activeResize) return;
                    if (ev?.pointerId !== undefined && handle.hasPointerCapture?.(ev.pointerId)) {
                        handle.releasePointerCapture(ev.pointerId);
                    }
                    activeResize = null;
                    document.body.style.cursor = '';
                    try {
                        localStorage.setItem(Config.STAMP_DRAWER_WIDTH_KEY, String(drawerWidth));
                        localStorage.setItem(Config.STAMP_DRAWER_TOP_KEY, String(drawerOffsetY));
                    } catch (_) {}
                };

                handle.addEventListener('pointerup', finishResize);
                handle.addEventListener('pointercancel', finishResize);
                handle.addEventListener('lostpointercapture', finishResize);

                drawerBody.appendChild(handle);
            });

            function redrawRefCanvas() {
                refCtx.clearRect(0, 0, refCanvas.width, refCanvas.height);
                CanvasEngine.drawBackdrop(refCtx, refCanvas.width, refCanvas.height);
                if (sourceComposite) {
                    refCtx.drawImage(sourceComposite, 0, 0);
                }

                const active = getActiveSelection();
                if (active && active.cells.length > 0) {
                    const isNoOp = isTargetAlreadyMatching({ kind: 'cells', cells: active.cells }, source || lastSource);
                    refCtx.fillStyle = isNoOp
                        ? 'rgba(140, 150, 175, 0.14)'
                    : (active.isSingle ? 'rgba(92, 184, 92, 0.26)' : 'rgba(212, 175, 55, 0.24)');
                    active.cells.forEach(([x, y]) => refCtx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                    refCtx.strokeStyle = isNoOp ? '#7a8299' : (active.isSingle ? '#7ee87e' : '#ffd700');
                    refCtx.lineWidth = 2.5;
                    CanvasEngine.strokePerimeter(refCtx, active.cells);
                }

                const hovExtraFile = State.hoveredAnimInfo ? State.hoveredAnimInfo.item.file : null;
                refExtrasGrid.querySelectorAll('[data-ref-extra]').forEach(card => {
                    const f = card.dataset.refExtra;
                    const match = hovExtraFile && (
                        !State.isShiftHeld
                        ? f === hovExtraFile
                        : State.hoveredAnimInfo.group.items.some(it => it.file === f)
                    );
                    card.style.borderColor = match ? (!State.isShiftHeld ? '#7ee87e' : '#ffd700') : '#2c3d30';
                    card.style.backgroundColor = match ? '#223325' : '#121814';
                });
            }

            function renderRefExtrasStrip() {
                refExtrasGrid.innerHTML = '';
                const previewList = [
                    { file: 'portal.png', label: 'Portal' },
                    { file: 'speedpad.png', label: 'Boost' },
                    { file: 'splats.png', label: 'Splats' },
                    { file: 'gravitywell.png', label: 'Vortex' }
                ];
                previewList.forEach(item => {
                    const srcVal = sourceExtrasMap.get(item.file) ?? null;
                    const box = el('div', { 'data-ref-extra': item.file, title: item.label + ' (' + item.file + ')' }, {
                        backgroundColor: '#121814', border: '1px solid #2c3d30', borderRadius: '4px',
                        padding: '3px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px'
                    });
                    const thumb = el('div', {}, {
                        width: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                        overflow: 'hidden', backgroundColor: '#16181d', borderRadius: '2px'
                    });
                    const url = typeof srcVal === 'string' ? srcVal : (srcVal && srcVal.src ? srcVal.src : null);
                    if (!url) {
                        thumb.textContent = '—';
                        thumb.style.fontSize = '10px';
                        thumb.style.color = '#666';
                    } else if (item.file === 'portal.png' || item.file === 'speedpad.png') {
                        const anim = el('div', { className: 'tp-mixer-anim-active' }, { width: '26px', height: '26px' });
                        setSafeBgUrl(anim, url);
                        thumb.appendChild(anim);
                    } else {
                        thumb.appendChild(el('img', { src: url }, {
                            width: '26px', height: '26px', objectFit: 'contain', imageRendering: 'pixelated'
                        }));
                    }
                    box.append(thumb, el('span', { text: item.label }, { fontSize: '9px', color: '#9ab09e' }));
                    refExtrasGrid.appendChild(box);
                });
            }

            async function buildSourcePreview(nextSource) {
                const seq = ++renderSeq;
                sourceExtrasMap.clear();
                const canvas = document.createElement('canvas');
                canvas.width = Config.COLS * Config.TILE_SIZE;
                canvas.height = Config.ROWS * Config.TILE_SIZE;
                const ctx = canvas.getContext('2d');
                ctx.imageSmoothingEnabled = false;

                if (nextSource.kind === 'pack') {
                    const pack = State.packs[nextSource.packIdx];
                    if (pack) {
                        const img = await ImageLoader.loadPackImage(pack);
                        if (seq !== renderSeq) return;
                        if (img) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        await Promise.all(Config.ALL_EXTRA_ITEMS.map(async it => {
                            const exImg = await ImageLoader.loadExtraImage(pack, it.file);
                            sourceExtrasMap.set(it.file, exImg || null);
                        }));
                    }
                } else if (nextSource.kind === 'preset') {
                    const decoded = await ShareCodec.decode(nextSource.code);
                    if (seq !== renderSeq) return;
                    if (decoded.ok) {
                        const { data } = decoded;
                        const slugToIdx = new Map(State.packs.map((p, i) => [p.slug, i]));
                        const baseIdx = slugToIdx.get(data.b) ?? 0;
                        let customBaseImg = null;
                        if (data.b === Config.CUSTOM_SLUG && data.u) {
                            customBaseImg = await ImageLoader.loadExternalCORS(data.u);
                        }
                        if (!customBaseImg && State.packs[baseIdx]) {
                            await ImageLoader.loadPackImage(State.packs[baseIdx]);
                        }
                        const baseImg = customBaseImg || (State.packs[baseIdx] ? State.packs[baseIdx].img : null);
                        if (baseImg) ctx.drawImage(baseImg, 0, 0, canvas.width, canvas.height);

                        if (data.c && typeof data.c === 'object') {
                            for (const [slug, indices] of Object.entries(data.c)) {
                                const pIdx = slugToIdx.get(slug);
                                if (pIdx === undefined || !Array.isArray(indices)) continue;
                                const pImg = await ImageLoader.loadPackImage(State.packs[pIdx]);
                                if (!pImg) continue;
                                indices.forEach(flat => {
                                    const x = flat % Config.COLS;
                                    const y = Math.floor(flat / Config.COLS);
                                    const T = Config.TILE_SIZE;
                                    ctx.clearRect(x * T, y * T, T, T);
                                    ctx.drawImage(pImg, x * T, y * T, T, T, x * T, y * T, T, T);
                                });
                            }
                        }

                        for (const item of Config.ALL_EXTRA_ITEMS) {
                            const token = (data.e && item.file in data.e) ? data.e[item.file] : (data.b === Config.CUSTOM_SLUG && data.be ? data.be[item.file] : data.b);
                            if (typeof token === 'string' && token.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                                sourceExtrasMap.set(item.file, token.slice(Config.CUSTOM_EXTRA_PREFIX.length));
                            } else if (token && slugToIdx.has(token)) {
                                const exImg = await ImageLoader.loadExtraImage(State.packs[slugToIdx.get(token)], item.file);
                                sourceExtrasMap.set(item.file, exImg || null);
                            }
                        }

                        const expandP = (p = {}) => ({
                            hue: Number(p.h) || 0,
                            sat: p.s !== undefined ? Number(p.s) : 100,
                            bright: p.b !== undefined ? Number(p.b) : 100,
                            contrast: p.c !== undefined ? Number(p.c) : 100,
                            tintEnabled: Boolean(p.te),
                            tintColor: p.tc || '#00e5ff',
                            tintStrength: p.ts !== undefined ? Number(p.ts) : 60,
                            circleMask: Boolean(p.cm),
                            circleRadius: p.cr !== undefined ? Number(p.cr) : 19
                        });
                        const resolveSrc = tok => {
                            if (tok === null) return null;
                            if (tok === Config.CUSTOM_SLUG && data.u) return data.u;
                            if (typeof tok === 'string' && tok.startsWith(Config.CUSTOM_EXTRA_PREFIX)) return tok.slice(Config.CUSTOM_EXTRA_PREFIX.length);
                            return slugToIdx.has(tok) ? slugToIdx.get(tok) : undefined;
                        };

                        const previewCellItems = [];
                        if (Array.isArray(data.rc)) {
                            for (const grp of data.rc) {
                                const srcVal = resolveSrc(grp?.src);
                                if (srcVal === undefined || !Array.isArray(grp.cells)) continue;
                                const params = expandP(grp.p);
                                grp.cells.forEach(flat => {
                                    const x = flat % Config.COLS;
                                    const y = Math.floor(flat / Config.COLS);
                                    if (x >= 0 && x < Config.COLS && y >= 0 && y < Config.ROWS) {
                                        previewCellItems.push({ x, y, source: srcVal, params });
                                    }
                                });
                            }
                        }
                        const previewExtraItems = [];
                        if (data.re && typeof data.re === 'object') {
                            for (const [file, spec] of Object.entries(data.re)) {
                                const srcVal = resolveSrc(spec?.src);
                                if (srcVal === undefined) continue;
                                previewExtraItems.push({
                                    file,
                                    source: srcVal,
                                    activeParams: expandP(spec.ap || spec.p || {}),
                                    cooldownParams: expandP(spec.cp || spec.p || {})
                                });
                            }
                        }
                        if (previewCellItems.length > 0 || previewExtraItems.length > 0) {
                            const { bakedCells, bakedExtras } = await CanvasEngine.bakeRecoloredAssets({
                                cellItems: previewCellItems,
                                extraItems: previewExtraItems
                            });
                            if (seq !== renderSeq) return;
                            const T = Config.TILE_SIZE;
                            const cellsByUrl = new Map();
                            bakedCells.forEach(bc => {
                                let arr = cellsByUrl.get(bc.dataUrl);
                                if (!arr) { arr = []; cellsByUrl.set(bc.dataUrl, arr); }
                                arr.push([bc.x, bc.y]);
                            });
                            for (const [dataUrl, coords] of cellsByUrl.entries()) {
                                const bImg = await ImageLoader.loadExternalCORS(dataUrl);
                                if (!bImg) continue;
                                const box = CanvasEngine.getBoundingBox(coords);
                                coords.forEach(([x, y]) => {
                                    const sx = (x - box.minX) * T;
                                    const sy = (y - box.minY) * T;
                                    ctx.clearRect(x * T, y * T, T, T);
                                    ctx.drawImage(bImg, sx, sy, T, T, x * T, y * T, T, T);
                                });
                            }
                            for (const be of bakedExtras) {
                                sourceExtrasMap.set(be.file, be.dataUrl);
                            }
                        }
                    }
                }

                if (seq !== renderSeq) return;
                sourceComposite = canvas;
                renderRefExtrasStrip();
                redrawRefCanvas();
                redrawMainCanvas();
                refreshAnimHighlights();
            }

            const syncUI = (inspectOverride = null) => {
                const active = Boolean(source);
                const inspectOpen = inspectOverride !== null ? Boolean(inspectOverride) : (typeof isInspectMode !== 'undefined' && isInspectMode);
                if (active) {
                    const kindTag = source.kind === 'preset' ? 'Preset' : 'Pack';
                    drawerTitle.textContent = kindTag + ': ' + source.name;
                    drawerWrap.style.transition = 'max-width 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease';
                    drawerBody.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
                    drawerWrap.style.maxWidth = (drawerWidth + 24) + 'px';
                    drawerWrap.style.opacity = '1';
                    drawerWrap.style.pointerEvents = 'auto';
                    drawerBody.style.transform = 'translateX(0)';
                    requestAnimationFrame(() => applyDrawerPosition(drawerWidth, drawerOffsetY));
                } else {
                    drawerWrap.style.transition = 'max-width 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease 0.12s';
                    drawerBody.style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)';
                    drawerWrap.style.maxWidth = '0px';
                    drawerWrap.style.opacity = '0';
                    drawerWrap.style.pointerEvents = 'none';
                    drawerBody.style.transform = 'translateX(-100%)';
                }
                const baseAssemblyW = modalBevelShell.getBoundingClientRect().width || 692;
                const soloMaxSpacer = Math.max(0, window.innerWidth - baseAssemblyW - 36);
                const previewMaxSpacer = Math.max(0, window.innerWidth - (baseAssemblyW + TABLET_FULL_W) - 36);
                const spacerTargetW = isPreviewOpen
                ? (inspectOpen ? Math.min(previewMaxSpacer, 340) : 0)
                : (inspectOpen
                   ? Math.min(soloMaxSpacer, Math.max(drawerWidth, 420))
                   : (active ? Math.min(soloMaxSpacer, drawerWidth) : 0));
                stampLayoutSpacer.style.transition = 'width 0.28s cubic-bezier(0.22, 1, 0.36, 1), min-width 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
                setSpacerWidth(spacerTargetW);
                invalidateCanvasRects(320);

                if (typeof stampToolBtn !== 'undefined') {
                    stampLed.classList.toggle('is-green', active);
                    UIHelpers.applyPrimaryToolKeycap(stampToolBtn, {
                        theme: 'green',
                        state: active ? 'active' : 'idle'
                    });
                }
                syncModeLightStrip();
                RecolorBar.syncCursors();
                ensureConduitLoop(380);
            };

            const enter = nextSource => {
                if (RecolorBar.isToolMode) RecolorBar.close();
                source = nextSource;
                lastSource = nextSource;
                conduitFill = 0;
                conduitFillStartTs = performance.now() + 120;
                syncUI();
                buildSourcePreview(nextSource);
                [0, 55, 110].forEach((delay, idx) => {
                    setTimeout(() => {
                        if (source === nextSource) triggerConduitPulse('to-tablet', 1.0 - idx * 0.08);
                    }, delay);
                });
            };

            const exit = () => {
                if (!source) return;
                source = null;
                syncUI();
            };

            changeBtn.addEventListener('click', () => {
                triggerConduitPulse('to-button', 0.85);
                if (source && source.kind === 'preset') {
                    Dialogs.openPresetsDialog(() => syncAllUI(true), showWorkshopNotice, enter);
                } else {
                    Dialogs.openBasePackPickerSubwindow(selectBasePack, { initialStampMode: true, onEnterStampMode: enter });
                }
            });
            doneBtn.addEventListener('click', () => {
                triggerConduitPulse('to-button', 0.8);
                exit();
            });

            const activeFlyers = new Set();
            const activeFlightResolvers = new Set();

            const skipFlights = () => {
                activeFlyers.forEach(f => f.remove());
                activeFlyers.clear();
                const resolvers = Array.from(activeFlightResolvers);
                activeFlightResolvers.clear();
                resolvers.forEach(fn => fn());
            };

            const isTargetAlreadyMatching = (target, srcOverride = null) => {
                const activeSrc = srcOverride || source;
                if (!activeSrc || !target) return true;
                if (activeSrc.kind === 'pack') {
                    if (target.kind === 'cells') {
                        return target.cells.every(([x, y]) => State.cellAssignments[`${x},${y}`] === activeSrc.packIdx);
                    }
                    if (target.kind === 'extra' && !target.scope) {
                        const pack = State.packs[activeSrc.packIdx];
                        return target.items.every(it => {
                            const expected = pack?.extras?.[it.file] ? activeSrc.packIdx : null;
                            return (State.extraAssignments[it.file] ?? null) === expected;
                        });
                    }
                }
                return false;
            };

            const launchCloneTileFlight = (target, fastSwipe = false) => {
                if (!sourceComposite || !target || target.kind !== 'cells' || !target.cells.length) return null;
                const refRect = refCanvas.getBoundingClientRect();
                const mainRect = mainCanvas.getBoundingClientRect();
                if (!refRect.width || !mainRect.width) return null;

                const box = CanvasEngine.getBoundingBox(target.cells);
                const T = Config.TILE_SIZE;
                const scaleRefX = refRect.width / refCanvas.width;
                const scaleRefY = refRect.height / refCanvas.height;
                const scaleMainX = mainRect.width / mainCanvas.width;
                const scaleMainY = mainRect.height / mainCanvas.height;

                const srcX = refRect.left + box.minX * T * scaleRefX;
                const srcY = refRect.top + box.minY * T * scaleRefY;
                const srcW = box.w * T * scaleRefX;
                const srcH = box.h * T * scaleRefY;

                const dstX = mainRect.left + box.minX * T * scaleMainX;
                const dstY = mainRect.top + box.minY * T * scaleMainY;
                const dstW = box.w * T * scaleMainX;
                const dstH = box.h * T * scaleMainY;

                const flyer = CanvasEngine.renderCellsPreview(target.cells, sourceComposite, 1);
                Object.assign(flyer.style, {
                    position: 'fixed',
                    left: `${Math.round(srcX)}px`,
                    top: `${Math.round(srcY)}px`,
                    width: `${Math.round(srcW)}px`,
                    height: `${Math.round(srcH)}px`,
                    margin: '0',
                    borderRadius: '3px',
                    border: '1.5px solid #7ee87e',
                    backgroundColor: '#121212',
                    pointerEvents: 'none',
                    zIndex: '10011',
                    transformOrigin: 'center center'
                });
                document.body.appendChild(flyer);
                activeFlyers.add(flyer);

                flyer.style.transformOrigin = 'top left';

                const dx = dstX - srcX;
                const dy = dstY - srcY;
                const sx = dstW / Math.max(1, srcW);
                const sy = dstH / Math.max(1, srcH);
                const hoverLift = fastSwipe ? -7 : -12;
                const hoverXShift = fastSwipe ? -2 : -4;
                const hoverScale = fastSwipe ? 1.02 : 1.035;
                const duration = fastSwipe ? 135 : 230;

                if (typeof flyer.animate !== 'function') {
                    activeFlyers.delete(flyer);
                    flyer.remove();
                    return null;
                }

                // Ground shadow directly on target cells: tightens and darkens as piece slams down, then disappears
                const shadowEl = el('div', {}, {
                    position: 'fixed',
                    left: `${Math.round(dstX)}px`,
                    top: `${Math.round(dstY)}px`,
                    width: `${Math.round(dstW)}px`,
                    height: `${Math.round(dstH)}px`,
                    borderRadius: '4px',
                    backgroundColor: 'rgba(0, 0, 0, 0.72)',
                    boxShadow: '0 0 12px 4px rgba(0, 0, 0, 0.75)',
                    pointerEvents: 'none',
                    zIndex: '10010',
                    transformOrigin: 'center center',
                    opacity: '0'
                });
                document.body.appendChild(shadowEl);
                activeFlyers.add(shadowEl);

                shadowEl.animate([
                    { opacity: 0, transform: 'translate(8px, 10px) scale(1.12)', filter: 'blur(5px)', offset: 0 },
                    { opacity: 0.32, transform: 'translate(6px, 8px) scale(1.08)', filter: 'blur(4px)', offset: 0.45 },
                    { opacity: 0.78, transform: 'translate(3px, 4px) scale(1.02)', filter: 'blur(2px)', offset: 0.78 },
                    { opacity: 0.92, transform: 'translate(0px, 0px) scale(0.99)', filter: 'blur(0.5px)', offset: 0.96 },
                    { opacity: 0, transform: 'translate(0px, 0px) scale(0.98)', filter: 'blur(0px)', offset: 1 }
                ], { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });

                const keyframes = fastSwipe
                ? [
                    { transform: 'translate(0px, 0px) scale(1, 1)', boxShadow: '0 3px 8px rgba(0,0,0,0.65)', offset: 0 },
                    { transform: `translate(${Math.round(dx + hoverXShift)}px, ${Math.round(dy + hoverLift)}px) scale(${(sx * hoverScale).toFixed(3)}, ${(sy * hoverScale).toFixed(3)})`, boxShadow: '0 10px 16px rgba(0,0,0,0.8), 0 0 6px rgba(126,232,126,0.35)', offset: 0.62 },
                    { transform: `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, boxShadow: '0 1px 3px rgba(0,0,0,0.7)', offset: 1 }
                ]
                : [
                    { transform: 'translate(0px, 0px) scale(1, 1)', boxShadow: '0 2px 5px rgba(0,0,0,0.6)', offset: 0 },
                    { transform: 'translate(-2px, -4px) scale(1.03, 1.03)', boxShadow: '0 6px 12px rgba(0,0,0,0.75), 0 0 6px rgba(126,232,126,0.35)', offset: 0.16 },
                    { transform: `translate(${Math.round(dx + hoverXShift)}px, ${Math.round(dy + hoverLift)}px) scale(${(sx * hoverScale).toFixed(3)}, ${(sy * hoverScale).toFixed(3)})`, boxShadow: '0 14px 20px rgba(0,0,0,0.85), 0 0 8px rgba(126,232,126,0.45)', offset: 0.76 },
                    { transform: `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, boxShadow: '0 1px 3px rgba(0,0,0,0.7)', offset: 1 }
                ];

                const anim = flyer.animate(keyframes, { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
                anim.onfinish = () => {
                    activeFlyers.delete(flyer);
                    activeFlyers.delete(shadowEl);
                    flyer.remove();
                    shadowEl.remove();
                };

                return new Promise(resolve => {
                    let done = false;
                    const finish = () => {
                        if (done) return;
                        done = true;
                        clearTimeout(timer);
                        activeFlightResolvers.delete(finish);
                        resolve();
                    };
                    const timer = setTimeout(finish, Math.max(0, duration - 25));
                    activeFlightResolvers.add(finish);
                });
            };

            let swipeSyncRaf = null;
            const scheduleCoalescedSwipeSync = () => {
                CanvasEngine.rebuildComposite();
                redrawMainCanvas();
                if (swipeSyncRaf !== null) return;
                swipeSyncRaf = requestAnimationFrame(() => {
                    swipeSyncRaf = null;
                    syncAllUI(false);
                });
            };

            async function stampTarget(target, coords = null, skipHistory = false, srcOverride = null, fastSwipe = skipHistory) {
                const activeSrc = srcOverride || source;
                if (!activeSrc || !target || isTargetAlreadyMatching(target, activeSrc)) return;

                const isSingleStamp = (target.kind === 'cells' && target.cells.length === 1)
                || (target.kind === 'extra' && target.items.length === 1);
                if (source) {
                    triggerConduitPulse('to-button', isSingleStamp ? (0.65 + Math.random() * 0.15) : (0.88 + Math.random() * 0.12));
                    const flightPromise = launchCloneTileFlight(target, fastSwipe);
                    if (flightPromise) {
                        await flightPromise;
                    }
                }

                if (coords && typeof coords.x === 'number' && typeof coords.y === 'number') {
                    const puffCount = fastSwipe ? 3 : 6;
                    for (let i = 0; i < puffCount; i++) {
                        const angle = (Math.PI * 2 * i) / puffCount + (Math.random() * 0.45 - 0.22);
                        const dist = 12 + Math.random() * 8;
                        const size = Math.round(14 + Math.random() * 8);
                        const puff = el('div', { className: 'tp-stamp-smoke-puff' }, {
                            left: `${coords.x}px`,
                            top: `${coords.y}px`,
                            width: `${size}px`,
                            height: `${size}px`
                        });
                        puff.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
                        puff.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist)}px`);
                        puff.style.animationDelay = `${Math.round(Math.random() * 25)}ms`;
                        document.body.appendChild(puff);
                        setTimeout(() => puff.remove(), 400);
                    }
                }
                if (activeSrc.kind === 'preset') {
                    const res = await Dialogs.importPresetCategories(activeSrc.code, {
                        cells: target.kind === 'cells' ? target.cells : null,
                        extraFiles: target.kind === 'extra' ? target.items.map(it => it.file) : null
                    }, null);
                    if (!res.ok) {
                        showWorkshopNotice(res.error);
                        return;
                    }
                    if (skipHistory) scheduleCoalescedSwipeSync();
                    else await syncAllUI(true);
                    triggerTargetSavePulse(target.kind === 'cells' ? { cells: target.cells } : { files: target.items.map(it => it.file) });
                    if (res.warnings?.length > 0) showWorkshopNotice(res.warnings.join(' '));
                    return;
                }

                // Stamping from a Pack
                const pack = State.packs[activeSrc.packIdx];
                if (!pack) return;
                if (target.kind === 'cells') {
                    await ImageLoader.loadPackImage(pack);
                    target.cells.forEach(([x, y]) => {
                        State.cellAssignments[x + ',' + y] = activeSrc.packIdx;
                        State.clearCellRecolor(x, y);
                    });
                    if (skipHistory) scheduleCoalescedSwipeSync();
                    else await syncAllUI(true);
                    triggerTargetSavePulse({ cells: target.cells });
                } else if (target.kind === 'extra') {
                    const scope = target.scope || null;
                    for (const item of target.items) {
                        const img = await ImageLoader.loadExtraImage(pack, item.file);
                        if (scope && target.items.length === 1) {
                            const T = Config.TILE_SIZE;
                            const isSplats = item.file === 'splats.png';
                            const w = isSplats ? 840 : 5 * T;
                            const h = isSplats ? 240 : T;
                            const curRes = await ImageLoader.resolveExtraAssignment(item.file);
                            const baseImg = curRes.img || await ImageLoader.loadExternalCORS('/images/' + item.file);
                            const out = document.createElement('canvas');
                            out.width = w;
                            out.height = h;
                            const oCtx = out.getContext('2d');
                            if (baseImg) oCtx.drawImage(baseImg, 0, 0, w, h);
                            if (isSplats) {
                                const halfH = Math.floor(h / 2);
                                if (scope === 'active') {
                                    oCtx.clearRect(0, 0, w, halfH);
                                    if (img) oCtx.drawImage(img, 0, 0, w, halfH, 0, 0, w, halfH);
                                } else if (scope === 'cooldown') {
                                    oCtx.clearRect(0, halfH, w, h - halfH);
                                    if (img) oCtx.drawImage(img, 0, halfH, w, h - halfH, 0, halfH, w, h - halfH);
                                }
                            } else if (scope === 'active') {
                                oCtx.clearRect(0, 0, 4 * T, T);
                                if (img) oCtx.drawImage(img, 0, 0, 4 * T, T, 0, 0, 4 * T, T);
                            } else if (scope === 'cooldown') {
                                oCtx.clearRect(4 * T, 0, T, T);
                                if (img) oCtx.drawImage(img, 4 * T, 0, T, T, 4 * T, 0, T, T);
                            }
                            const dataUrl = out.toDataURL('image/png');
                            await ImageLoader.loadExternalCORS(dataUrl);
                            State.extraAssignments[item.file] = dataUrl;
                        } else {
                            State.extraAssignments[item.file] = img ? activeSrc.packIdx : null;
                        }
                        State.clearExtraRecolor(item.file);
                    }
                    await syncAllUI(!skipHistory);
                    triggerTargetSavePulse({ files: target.items.map(it => it.file) });
                }
            }

            return {
                drawer: drawerWrap,
                conduit: conduitCanvas,
                spacer: stampLayoutSpacer,
                get isActive() { return Boolean(source); },
                get isGhostActive() { return Boolean(source || (State.isAltHeld && lastSource && !document.querySelector('[data-tp-submodal="true"]'))); },
                get effectiveSource() { return source || (State.isAltHeld ? lastSource : null); },
                get sourceCanvas() { return sourceComposite; },
                getExtraPreviewUrl(file) {
                    const val = sourceExtrasMap.get(file);
                    if (!val) return null;
                    return typeof val === 'string' ? val : (val.src || null);
                },
                get isFlightActive() { return activeFlightResolvers.size > 0 || activeFlyers.size > 0; },
                get lastSource() { return lastSource; },
                get cursor() {
                    const fill = !State.isShiftHeld ? '#7ee87e' : '#f2f5fc';
                    return makeStampCursor(fill, pressStage);
                },
                enter,
                exit() {
                    skipFlights();
                    exit();
                },
                skipFlights,
                pulsePress,
                redrawRefCanvas,
                syncLayout: syncUI,
                redrawConduit: () => renderConduit(performance.now()),
                isTargetAlreadyMatching,
                stampTarget
            };
        })();

        const isPreviewOpenInit = (() => {
            try { return localStorage.getItem(Config.PREVIEW_OPEN_KEY) === 'true'; } catch (_) { return false; }
        })();

        const bgModes = [
            { id: 'dark', label: 'Dark' },
            { id: 'floor', label: 'Floor' },
            { id: 'light', label: 'Light' }
        ];

        const bgButtons = bgModes.map((m, i) => {
            const radius = i === 0 ? '4px 0 0 4px' : (i === bgModes.length - 1 ? '0 4px 4px 0' : '0');
            const labelSpan = el('span', { text: m.label }, {
                display: 'inline-block', transition: 'transform 0.08s ease'
            });
            const b = el('button', { className: 'tp-btn' }, {
                height: '24px', boxSizing: 'border-box', padding: '0 6px', fontSize: '11px',
                borderRadius: radius, marginLeft: i > 0 ? '-1px' : '0', outline: 'none'
            }, [labelSpan]);
            b.addEventListener('click', () => {
                CanvasEngine.setBgMode(m.id);
                syncBgButtons();
                redrawMainCanvas();
                syncSpecimenWellBackdrops();
            });
            return { id: m.id, btn: b, labelSpan };
        });

        function syncBgButtons() {
            bgButtons.forEach(({ id, btn }) => {
                const active = CanvasEngine.bgMode === id;
                btn.classList.toggle('tp-btn-latched', active);
                btn.classList.toggle('tp-btn-amber-lit', active);
                btn.style.zIndex = active ? '0' : '1';
                btn.style.position = 'relative';
            });
        }
        syncBgButtons();

        let cachedFloorTileUrl = '';
        function syncSpecimenWellBackdrops() {
            const mode = CanvasEngine.bgMode;
            if (mode === 'floor') {
                const fCanvas = document.createElement('canvas');
                fCanvas.width = Config.TILE_SIZE;
                fCanvas.height = Config.TILE_SIZE;
                fCanvas.getContext('2d').drawImage(
                    CanvasEngine.compositeCanvas,
                    13 * Config.TILE_SIZE, 4 * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE,
                    0, 0, Config.TILE_SIZE, Config.TILE_SIZE
                );
                cachedFloorTileUrl = fCanvas.toDataURL('image/png');
            }
            document.querySelectorAll('.tp-specimen-well').forEach(well => {
                if (mode === 'light') {
                    well.style.backgroundColor = '#d4d4d4';
                    well.style.backgroundImage = 'none';
                } else if (mode === 'floor' && cachedFloorTileUrl) {
                    well.style.backgroundColor = '#121318';
                    setSafeBgUrl(well, cachedFloorTileUrl);
                    well.style.backgroundSize = 'auto 100%';
                    well.style.backgroundRepeat = 'repeat';
                    well.style.backgroundOrigin = 'content-box';
                    well.style.backgroundPosition = '0 0';
                    well.style.imageRendering = 'pixelated';
                } else {
                    well.style.backgroundColor = '#121318';
                    well.style.backgroundImage = 'none';
                }
            });
        }

        const bgGroup = el('div', {}, {
            display: 'inline-flex', alignItems: 'stretch', height: '24px', borderRadius: '4px',
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.45)'
        }, bgButtons.map(x => x.btn));

        let isPreviewOpen = isPreviewOpenInit;
        const previewBtnLabel = el('span', { text: 'Preview' }, {
            display: 'inline-block', transition: 'transform 0.08s ease', lineHeight: '1'
        });
        const previewToggleBtn = el('button', {
            type: 'button',
            className: 'tp-btn',
            title: 'Toggle Live Map Preview • Right-Click to toggle Clean / Cluttered'
        }, {
            height: '24px', boxSizing: 'border-box', padding: '0 8px', fontSize: '11px',
            fontWeight: '600', lineHeight: '1', outline: 'none'
        }, [previewBtnLabel]);

        const syncPreviewButtonStyle = () => {
            const active = isPreviewOpen;
            previewToggleBtn.classList.toggle('tp-btn-latched', active);
            previewToggleBtn.classList.toggle('tp-btn-amber-lit', active);
        };
        syncPreviewButtonStyle();

        const makeToolIcon = pathHtml => {
            const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('width', '13');
            svg.setAttribute('height', '13');
            svg.setAttribute('viewBox', '0 0 16 16');
            svg.style.flexShrink = '0';
            svg.innerHTML = pathHtml;
            return svg;
        };

        const recolorLed = el('span', { className: 'tp-led-dot' }, { marginRight: '5px' });
        const recolorToolSvg = makeToolIcon('<path fill="currentColor" d="M12.6 1.6a1.7 1.7 0 0 1 2.4 2.4L8.4 10.6 6 8.2l6.6-6.6zM5.3 9.1l1.8 1.8c-.6 1.7-1.8 3-4.4 3.3.8-1.4 1.2-3.2 2.6-5.1z"/>');
        const recolorToolBtn = el('button', {
            className: 'tp-btn',
            title: 'Recolor Tool [R] (or Right-Click anywhere)'
        }, { height: '24px', boxSizing: 'border-box', padding: '0 7px', lineHeight: '1', display: 'inline-flex', alignItems: 'center', outline: 'none' }, [recolorLed, recolorToolSvg]);
        recolorToolBtn.addEventListener('click', () => {
            if (StampMode.isActive) StampMode.exit();
            RecolorBar.setToolMode(!RecolorBar.isToolMode);
        });

        const stampLed = el('span', { className: 'tp-led-dot' }, { marginRight: '5px' });
        const stampToolSvg = makeToolIcon('<g transform="rotate(90 8 8)"><path fill="currentColor" d="M2 2h7v7H2V2zm9 3h3v9H5v-3h2v1h5V7h-1V5z"/></g>');
        const stampToolBtn = el('button', {
            className: 'tp-btn',
            title: 'Clone Tool [C]: Clone single tiles or Shift+Click groups (Alt+Click anywhere, or Shift+C / Right-Click to resume)'
        }, { height: '24px', boxSizing: 'border-box', padding: '0 7px', lineHeight: '1', display: 'inline-flex', alignItems: 'center', outline: 'none' }, [stampLed, stampToolSvg]);
        stampToolBtn.addEventListener('click', () => {
            if (StampMode.isActive) {
                StampMode.exit();
                return;
            }
            if (RecolorBar.isToolMode) RecolorBar.close();
            Dialogs.openBasePackPickerSubwindow(selectBasePack, { initialStampMode: true, onEnterStampMode: StampMode.enter });
        });
        stampToolBtn.addEventListener('contextmenu', e => {
            e.preventDefault();
            e.stopPropagation();
            if (StampMode.isActive) {
                StampMode.exit();
            } else if (StampMode.lastSource) {
                if (RecolorBar.isToolMode) RecolorBar.close();
                StampMode.enter(StampMode.lastSource);
            }
        });
        UIHelpers.applyPrimaryToolKeycap(recolorToolBtn, { theme: 'cyan', state: 'idle' });
        UIHelpers.applyPrimaryToolKeycap(stampToolBtn, { theme: 'green', state: 'idle' });

        let isInspectMode = false;
        let inspectZoom = 2.0;
        let isShiftWheelZooming = false;
        let shiftWheelTimer = null;
        const bumpShiftWheelLock = () => {
            isShiftWheelZooming = true;
            State.isShiftHeld = false;
            if (shiftWheelTimer) clearTimeout(shiftWheelTimer);
            shiftWheelTimer = setTimeout(() => {
                isShiftWheelZooming = false;
                shiftWheelTimer = null;
            }, 350);
        };
        const inspectToolSvg = makeToolIcon('<path fill="currentColor" d="M6.8 1.5a5.3 5.3 0 1 0 3.3 9.4l3.5 3.5 1.4-1.4-3.5-3.5a5.3 5.3 0 0 0-4.7-8zm0 2a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6z"/>');
        const inspectToolBtn = el('button', {
            className: 'tp-btn',
            title: 'Inspect Loupe [I]: Magnify & compare Before/After live while editing (Scroll wheel to zoom)'
        }, { height: '24px', boxSizing: 'border-box', padding: '0 8px', lineHeight: '1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', outline: 'none' }, [inspectToolSvg]);

        const setInspectMode = val => {
            isInspectMode = Boolean(val);
            if (!isInspectMode) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
            } else if (RecolorBar.isEditing) {
                refreshPinnedRecolorInspect();
            }
            inspectToolBtn.classList.toggle('tp-btn-latched', isInspectMode);
            inspectToolBtn.classList.toggle('tp-btn-amber-lit', isInspectMode);
            syncFooterLegend();
            RecolorBar.syncCursors();
            StampMode.syncLayout(isInspectMode);
        };

        inspectToolBtn.addEventListener('click', () => setInspectMode(!isInspectMode));
        const onWinResize = () => {
            cachedMainRect = null;
            cachedPreviewRect = null;
            if (isInspectMode || StampMode.isActive) StampMode.syncLayout(isInspectMode);
            StampMode.redrawConduit();
        };
        window.addEventListener('resize', onWinResize);

        [resetBtn, applyExportBtn].forEach(b => {
            b.style.padding = '4px 8px';
            b.style.whiteSpace = 'nowrap';
        });
        [undoBtn, redoBtn].forEach(b => {
            b.style.padding = '4px 8px';
        });

        const makeToolbarSep = () => el('div', {}, {
            width: '1px', height: '18px', backgroundColor: '#343741', margin: '0 -1px', flexShrink: '0'
        });

        const historyGroup = el('div', {}, {
            display: 'flex', alignItems: 'center', gap: '4px'
        }, [resetBtn, undoBtn, redoBtn]);

        const toolsGroup = el('div', {}, {
            display: 'flex', alignItems: 'center', gap: '4px'
        }, [recolorToolBtn, stampToolBtn]);

        const viewGroup = el('div', {}, {
            display: 'flex', alignItems: 'center', gap: '9px'
        }, [bgGroup, inspectToolBtn, previewToggleBtn]);

        const deckTotalWidth = `${Config.COLS * Config.TILE_SIZE + 14}px`;
        const topBarWidth = deckTotalWidth;
        animBar.style.width = deckTotalWidth;
        staticExtrasBar.style.width = deckTotalWidth;
        workshopNotice.style.width = deckTotalWidth;
        const centerControls = el('div', {}, {
            display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'space-between', gap: '4px',
            backgroundColor: '#16171b', border: '1px solid #2e3038', borderRadius: '6px',
            padding: '4px 8px', marginTop: '2px', boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.45)'
        }, [
            ledBank,
            el('div', {}, {
                height: '1px',
                backgroundColor: '#2e3038',
                boxShadow: '0 1px 0 rgba(255, 255, 255, 0.04)',
                margin: '0 -8px'
            }),
            el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px' }, [baseWrapper, presetsBtn])
        ]);
        const headerRightCluster = el('div', {}, {
            display: 'flex', flexDirection: 'row', alignItems: 'stretch', alignSelf: 'stretch', gap: '6px', flex: '1', minWidth: '156px',
            marginTop: '2px'
        }, [uploadStatusPill, closeBtn]);
        const headerTopRow = el('div', {}, {
            display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px', width: '100%',
            paddingBottom: '13px'
        }, [title, centerControls, headerRightCluster]);
        title.style.alignSelf = 'stretch';
        title.style.marginBottom = '-6px';
        const controls = el('div', {}, {
            display: 'flex', flexWrap: 'nowrap', alignItems: 'center', justifyContent: 'space-between', width: '100%',
            boxSizing: 'border-box', backgroundColor: '#16171b', border: '1px solid #2e3038',
            borderRadius: '6px', padding: '5px 8px', boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.45)'
        }, [
            historyGroup,
            makeToolbarSep(),
            toolsGroup,
            makeToolbarSep(),
            viewGroup,
            makeToolbarSep(),
            applyExportBtn
        ]);
        centerControls.style.alignSelf = 'stretch';

        const topBarCastShadow = el('div', {}, {
            position: 'absolute',
            left: '0',
            right: '0',
            bottom: '-15px',
            height: '15px',
            // Matching 11 o'clock directional lighting: softer on left corner, deeper toward right
            background: 'linear-gradient(90deg, rgba(0, 0, 0, 0.52) 0%, rgba(0, 0, 0, 0.84) 45%, rgba(0, 0, 0, 0.98) 100%)',
            maskImage: 'linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.55) 42%, transparent 100%)',
            webkitMaskImage: 'linear-gradient(180deg, #000 0%, rgba(0, 0, 0, 0.55) 42%, transparent 100%)',
            pointerEvents: 'none',
            zIndex: '-1'
        });

        const recolorTapFill = el('div', {}, {
            position: 'absolute',
            inset: '0',
            borderRadius: 'inherit',
            backgroundColor: '#66f2ff',
            boxShadow: '0 0 10px 1px rgba(0, 229, 255, 0.95), inset 0 0 1.5px #ffffff',
            transformOrigin: 'top center',
            transform: 'scaleY(0)',
            opacity: '0',
            transition: 'transform 0.085s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.06s ease'
        });

        const makeStripTap = () => el('div', {}, {
            position: 'absolute',
            bottom: '3px',
            width: '4px',
            height: '8px',
            transform: 'translateX(-50%)',
            borderRadius: '2px 2px 0 0',
            backgroundColor: '#152c36',
            borderTop: '1px solid #081014',
            borderLeft: '1px solid #081014',
            borderRight: '1px solid #3c5c6b',
            boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.92)',
            transition: 'border-color 0.12s ease',
            pointerEvents: 'none',
            zIndex: '1'
        }, [recolorTapFill]);
        const recolorStripTap = makeStripTap();

        const modeLightFill = el('div', {}, {
            position: 'absolute',
            inset: '-1px',
            borderRadius: '2px',
            backgroundColor: '#66f2ff',
            border: '1px solid #00b8d4',
            boxShadow: '0 0 12px 2px rgba(0, 229, 255, 0.92), inset 0 0 2px #ffffff',
            transformOrigin: '24% 50%',
            transform: 'scaleX(0)',
            opacity: '0',
            pointerEvents: 'none'
        });

        const modeLightStrip = el('div', {}, {
            position: 'relative',
            width: '100%',
            height: '4px',
            marginTop: '3px',
            borderRadius: '2px',
            backgroundColor: '#152c36',
            borderTop: '1px solid #081014',
            borderLeft: '1px solid #081014',
            borderRight: '1px solid #3c5c6b',
            borderBottom: '1px solid #3c5c6b',
            boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.92)',
            pointerEvents: 'none'
        }, [modeLightFill, recolorStripTap]);

        function positionModeStripTaps() {
            const stripR = modeLightStrip.getBoundingClientRect();
            if (!stripR.width || !recolorToolBtn || !recolorToolBtn.isConnected) return;
            const bR = recolorToolBtn.getBoundingClientRect();
            const cx = Math.round((bR.left + bR.width * 0.5) - stripR.left);
            const gapH = Math.max(4, Math.round(stripR.top - bR.bottom) + 1);
            recolorStripTap.style.left = `${cx}px`;
            recolorStripTap.style.height = `${gapH}px`;
            modeLightFill.style.transformOrigin = `${cx}px 50%`;
        }

        let wasRecolorLit = false;
        function syncModeLightStrip() {
            if (!modeLightStrip) return;
            syncFooterLegend();
            positionModeStripTaps();
            const isRecolor = Boolean(RecolorBar.isToolMode);
            if (isRecolor === wasRecolorLit) return;
            wasRecolorLit = isRecolor;

            if (isRecolor) {
                recolorStripTap.style.borderColor = '#00b8d4';
                recolorTapFill.style.transition = 'transform 0.085s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.05s ease';
                recolorTapFill.style.transform = 'scaleY(1)';
                recolorTapFill.style.opacity = '1';

                modeLightFill.style.transition = 'transform 0.19s cubic-bezier(0.22, 1, 0.36, 1) 0.075s, opacity 0.06s ease 0.075s';
                modeLightFill.style.transform = 'scaleX(1)';
                modeLightFill.style.opacity = '1';
            } else {
                modeLightFill.style.transition = 'transform 0.14s cubic-bezier(0.4, 0, 0.6, 1), opacity 0.08s ease 0.07s';
                modeLightFill.style.transform = 'scaleX(0)';
                modeLightFill.style.opacity = '0';

                recolorTapFill.style.transition = 'transform 0.07s ease 0.11s, opacity 0.06s ease 0.12s';
                recolorTapFill.style.transform = 'scaleY(0)';
                recolorTapFill.style.opacity = '0';
                recolorStripTap.style.borderTopColor = '#081014';
                recolorStripTap.style.borderLeftColor = '#081014';
                recolorStripTap.style.borderRightColor = '#3c5c6b';
            }
        }

        const topBar = el('div', { className: 'tp-metal-grain' }, {
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '7px',
            alignSelf: 'stretch', margin: '-10px -12px 0 -12px', boxSizing: 'border-box',
            backgroundColor: '#3f4452',
            backgroundImage: 'linear-gradient(170deg, #4d5363 0%, #3b404e 58%, #2e323e 100%)',
            borderTop: '1px solid #9ea7bd',
            borderLeft: '1px solid #8890a6',
            borderRight: '1px solid #16181f',
            borderBottom: '3px solid #0e1015',
            borderRadius: '7px 7px 5px 5px',
            padding: '10px 12px 6px 12px',
            boxShadow: [
                'inset 0 1px 0 rgba(255, 255, 255, 0.28)',
                'inset 1px 0 0 rgba(255, 255, 255, 0.16)',
                'inset 0 -1px 0 rgba(255, 255, 255, 0.06)'
            ].join(', '),
            position: 'relative',
            zIndex: '5'
        }, [
            topBarCastShadow,
            headerTopRow,
            controls,
            modeLightStrip
        ]);

        const footerLegend = el('div', {}, {
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            fontFamily: "ui-monospace, 'Cascadia Mono', 'Consolas', monospace",
            fontSize: '10.5px',
            letterSpacing: '0.2px',
            color: '#9fb3c8',
            backgroundColor: '#0d1015',
            backgroundImage: 'repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.24) 0px, rgba(0, 0, 0, 0.24) 1px, transparent 1px, transparent 3px)',
            borderTop: '1px solid #07080a',
            borderLeft: '1px solid #07080a',
            borderRight: '1px solid #484e5e',
            borderBottom: '1px solid #484e5e',
            borderRadius: '5px',
            padding: '5px 9px',
            height: '42px',
            marginTop: 'auto',
            width: topBarWidth,
            maxWidth: '100%',
            boxSizing: 'border-box',
            boxShadow: 'inset 0 2px 7px rgba(0, 0, 0, 0.96), inset 0 0 12px rgba(0, 0, 0, 0.72), 0 1px 0 rgba(255, 255, 255, 0.1)',
            textShadow: '0 0 5px rgba(159, 179, 200, 0.25)',
            transition: 'border-color 0.18s ease, box-shadow 0.18s ease'
        });

        function syncFooterLegend() {
            if (!footerLegend) return;
            const makeItem = (keyText, descText, keyColor) => el('span', {}, { whiteSpace: 'nowrap' }, [
                el('b', { text: keyText }, { color: keyColor, textShadow: `0 0 6px ${keyColor}66` }),
                ` ${descText}`
            ]);
            const makeRow = nodes => el('div', {}, {
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '11px', lineHeight: '1.2'
            }, nodes);

            let row1;
            let row2;
            let rightBottomBorder = '#484e5e';
            if (StampMode.isActive) {
                rightBottomBorder = '#356e3d';
                row1 = [
                    makeItem('Click/Drag:', 'Clone Single', '#7ee87e'),
                    makeItem('Shift+Click:', 'Clone Group', '#f2f5fc'),
                    makeItem('Right-Click:', 'Exit Clone', '#ffd166')
                ];
                row2 = isInspectMode
                    ? [makeItem('Scroll:', 'Zoom Loupe (Shift Fast)', '#ffe866'), makeItem('C / Esc:', 'Exit', '#9aa2b8'), makeItem('Ctrl+Z:', 'Undo', '#8ecae6')]
                : [makeItem('C / Esc:', 'Exit Clone', '#ffd166'), makeItem('I:', 'Inspect Loupe', '#ffe866'), makeItem('Ctrl+Z / Y:', 'Undo / Redo', '#8ecae6')];
            } else if (RecolorBar.isEditing) {
                rightBottomBorder = '#266878';
                row1 = [
                    makeItem('Drag/Scroll:', 'Adjust', '#00e5ff'),
                    makeItem('Shift:', 'Fine', '#f2f5fc'),
                    makeItem('Right-Click Control:', 'Zero', '#ffd166')
                ];
                row2 = isInspectMode
                    ? [makeItem('Right-Click Tile:', 'Switch', '#00e5ff'), makeItem('Scroll Loupe:', 'Zoom (Shift Fast)', '#ffe866'), makeItem('Esc:', 'Cancel', '#ff9e80')]
                : [makeItem('Right-Click Tile:', 'Switch', '#00e5ff'), makeItem('I:', 'Inspect Before/After', '#ffe866'), makeItem('Esc:', 'Cancel Edit', '#ff9e80')];
            } else if (RecolorBar.isArmed) {
                rightBottomBorder = '#266878';
                row1 = [
                    makeItem('Click:', 'Recolor Group', '#00e5ff'),
                    makeItem('Shift+Click:', 'Single', '#f2f5fc'),
                    makeItem('Right-Click:', 'Disarm', '#ffd166')
                ];
                row2 = isInspectMode
                    ? [makeItem('Scroll:', 'Zoom Loupe (Shift Fast)', '#ffe866'), makeItem('R / Esc:', 'Disarm', '#ffd166')]
                : [makeItem('R / Esc:', 'Disarm Recolor', '#ffd166'), makeItem('I:', 'Inspect Loupe', '#ffe866')];
            } else {
                row1 = [
                    makeItem('Click:', 'Swap Group', '#ffd700'),
                    makeItem('Shift+Click:', 'Single', '#f2f5fc'),
                    makeItem('Alt+Drag:', 'Clone', '#7ee87e'),
                    makeItem('Right-Click:', 'Recolor', '#00e5ff')
                ];
                row2 = isInspectMode
                    ? [makeItem('Scroll:', 'Zoom Loupe (Shift Fast)', '#ffe866'), makeItem('Shift+Apply:', 'Export', '#7ab8ff'), makeItem('Ctrl+Z:', 'Undo', '#8ecae6')]
                : [makeItem('R:', 'Recolor', '#00e5ff'), makeItem('C:', 'Clone (Shift+C Resume)', '#7ee87e'), makeItem('I:', 'Inspect', '#ffe866'), makeItem('Shift+Apply:', 'Export', '#7ab8ff')];
            }

            footerLegend.style.borderRightColor = rightBottomBorder;
            footerLegend.style.borderBottomColor = rightBottomBorder;
            footerLegend.innerHTML = '';
            footerLegend.append(makeRow(row1), makeRow(row2));
        }

        const lowerDeckPlate = el('div', {}, {
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            alignSelf: 'stretch',
            margin: '-6px -12px -9px -12px',
            padding: '12px 12px 9px 12px',
            boxSizing: 'border-box',
            backgroundColor: 'transparent',
            backgroundImage: 'none',
            border: 'none',
            boxShadow: 'none',
            zIndex: '4'
        }, [
            canvasWrap,
            animBar,
            staticExtrasBar,
            footerLegend
        ]);

        const leftPane = el('div', {}, {
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px',
            width: deckTotalWidth, flexShrink: '0'
        }, [topBar, workshopNotice, RecolorBar.bay, lowerDeckPlate]);

        const animToggleBtn = el('button', { className: 'tp-btn', text: MapPreview.isAnimating ? '❚❚' : '▶', title: 'Pause / Resume animations' }, {
            padding: '3px 7px', fontSize: '11px'
        });
        animToggleBtn.addEventListener('click', () => {
            MapPreview.setAnimating(!MapPreview.isAnimating);
            animToggleBtn.textContent = MapPreview.isAnimating ? '❚❚' : '▶';
        });

        const cleanLabelSpan = el('span', { text: 'Clean' }, { display: 'inline-block', transition: 'transform 0.08s ease' });
        const clutteredLabelSpan = el('span', { text: 'Cluttered' }, { display: 'inline-block', transition: 'transform 0.08s ease' });
        const cleanBtn = el('button', { className: 'tp-btn' }, {
            height: '22px', boxSizing: 'border-box', padding: '0 7px', fontSize: '11px',
            borderRadius: '4px 0 0 4px', outline: 'none'
        }, [cleanLabelSpan]);
        const clutteredBtn = el('button', { className: 'tp-btn' }, {
            height: '22px', boxSizing: 'border-box', padding: '0 7px', fontSize: '11px',
            borderRadius: '0 4px 4px 0', marginLeft: '-1px', outline: 'none'
        }, [clutteredLabelSpan]);

        const previewCaption = el('div', {
            text: 'Switch to Cluttered to inspect all remaining tiles & effects.'
        }, {
            fontSize: '11px', color: '#9ea5b8', textAlign: 'center', maxWidth: `${MapPreview.canvas.width}px`, lineHeight: '1.2',
            textShadow: '0 -1px 0 rgba(0, 0, 0, 0.96), 0 1px 0 rgba(255, 255, 255, 0.12)'
        });

        function syncClutterButtons() {
            const c = MapPreview.isCluttered;
            const applyKeycap = (btn, active) => {
                btn.classList.toggle('tp-btn-latched', active);
                btn.classList.toggle('tp-btn-amber-lit', active);
                btn.style.zIndex = active ? '0' : '1';
                btn.style.position = 'relative';
            };
            applyKeycap(cleanBtn, !c);
            applyKeycap(clutteredBtn, c);
            previewCaption.style.visibility = c ? 'hidden' : 'visible';
        }
        cleanBtn.addEventListener('click', () => { MapPreview.setCluttered(false); syncClutterButtons(); });
        clutteredBtn.addEventListener('click', () => { MapPreview.setCluttered(true); syncClutterButtons(); });
        syncClutterButtons();

        const resetBallsBtn = el('button', {
            className: 'tp-btn',
            text: '↺',
            title: 'Reset dragged ball positions'
        }, { padding: '3px 7px', fontSize: '11px', display: 'none', color: '#ffd166', borderColor: '#8a6d28' });

        const resetBallsHint = el('div', {
            text: '▲ Click ↺ to reset balls'
        }, {
            position: 'absolute',
            top: 'calc(100% + 5px)',
            right: '0',
            backgroundColor: '#2b2414',
            color: '#ffd166',
            border: '1px solid #d4af37',
            borderRadius: '4px',
            padding: '3px 7px',
            fontSize: '10.5px',
            fontWeight: '600',
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 12px rgba(0,0,0,0.7)',
            zIndex: '25',
            pointerEvents: 'none',
            display: 'none'
        });

        let resetBallsHintTimer = null;
        const hideResetBallsHint = () => {
            resetBallsHint.style.display = 'none';
            if (resetBallsHintTimer) {
                clearTimeout(resetBallsHintTimer);
                resetBallsHintTimer = null;
            }
        };

        const syncResetBallsBtn = () => {
            const shouldShow = MapPreview.isBallMoved();
            const wasHidden = resetBallsBtn.style.display === 'none';
            resetBallsBtn.style.display = shouldShow ? 'inline-block' : 'none';
            if (!shouldShow) {
                hideResetBallsHint();
                return;
            }
            if (wasHidden) {
                resetBallsBtn.classList.remove('tp-reset-balls-blink');
                void resetBallsBtn.offsetWidth;
                resetBallsBtn.classList.add('tp-reset-balls-blink');

                let alreadySeen = false;
                try { alreadySeen = localStorage.getItem(Config.BALL_RESET_SEEN_KEY) === 'true'; } catch (_) {}
                if (!alreadySeen) {
                    try { localStorage.setItem(Config.BALL_RESET_SEEN_KEY, 'true'); } catch (_) {}
                    resetBallsHint.style.display = 'block';
                    if (resetBallsHintTimer) clearTimeout(resetBallsHintTimer);
                    resetBallsHintTimer = setTimeout(hideResetBallsHint, 3800);
                }
            }
        };

        resetBallsBtn.addEventListener('click', () => {
            MapPreview.resetBalls();
            syncResetBallsBtn();
        });
        syncResetBallsBtn();

        const resetBallsWrap = el('div', {}, {
            position: 'relative', display: 'inline-flex', alignItems: 'center'
        }, [resetBallsBtn, resetBallsHint]);

        const previewHeader = el('div', {}, {
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
            borderBottom: '1px solid #333', paddingBottom: '5px'
        }, [
            el('strong', { text: 'LIVE MAP PREVIEW' }, {
                fontFamily: "'Arial Narrow', 'Bahnschrift', 'Helvetica Neue', sans-serif",
                fontSize: '13.5px',
                fontWeight: '800',
                letterSpacing: '0.8px',
                color: '#c8b472',
                textShadow: '0 -1px 1px rgba(0, 0, 0, 0.98), 0 1px 0 rgba(255, 255, 255, 0.16)',
                userSelect: 'none'
            }),
            el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px' }, [resetBallsWrap, el('div', {}, { display: 'inline-flex' }, [cleanBtn, clutteredBtn]), animToggleBtn])
        ]);

        const previewCanvasWrap = el('div', {}, {
            border: '1px solid #3f434e', borderRadius: '4px', overflow: 'hidden', backgroundColor: '#121212',
            alignSelf: 'center', lineHeight: '0',
            boxShadow: 'inset 0 2px 6px rgba(0, 0, 0, 0.65), 0 1px 0 rgba(255, 255, 255, 0.05)'
        }, [MapPreview.canvas]);

        lastPreviewPointer = null;
        let pointerDownPos = null;
        let isDraggingPreview = false;
        let suppressNextClick = false;
        let pendingDragBall = null;
        let pendingDragOffset = null;

        MapPreview.canvas.style.cursor = 'pointer';
        let cachedPreviewRect = null;
        const getPreviewRect = () => cachedPreviewRect || (cachedPreviewRect = MapPreview.canvas.getBoundingClientRect());
        MapPreview.canvas.addEventListener('pointerenter', () => { cachedPreviewRect = MapPreview.canvas.getBoundingClientRect(); });

        const updatePreviewHover = e => {
            if (isDraggingPreview || MapPreview.isDraggingBall) return;
            State.isShiftHeld = e.shiftKey && !isShiftWheelZooming;
            const rect = getPreviewRect();
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
            const hit = MapPreview.getHitTarget(px, py, StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld);
            const overBall = Boolean(MapPreview.findBallAt(px, py));

            const altClone = State.isAltHeld && !document.querySelector('[data-tp-submodal="true"]') && !StampMode.isActive;
            MapPreview.canvas.style.cursor = (StampMode.isActive || altClone)
                ? StampMode.cursor
            : (RecolorBar.isToolMode ? RecolorBar.cursor : (overBall ? 'grab' : 'pointer'));
            State.previewHoveredTarget = hit;
            MapPreview.setHoveredTile(hit ? hit.highlight : null);
            redrawMainCanvas();
            refreshAnimHighlights();

            if (!hit || !isInspectMode) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }

            renderPreviewInspectTooltip(hit, overBall, e);
        };

        async function renderPreviewInspectTooltip(hit, overBall, e) {
            tooltip.style.borderColor = hit.isSingle ? '#7ee87e' : '#d4af37';
            tooltip.innerHTML = '';

            if (hit.kind === 'cells') {
                const uniquePacks = new Set(hit.cells.map(([x, y]) => {
                    const val = State.cellAssignments[`${x},${y}`];
                    return State.isCellCustom(val) ? 'Recolored' : (State.packs[val]?.name || 'Unknown');
                }));
                const sourceText = uniquePacks.size === 1 ? Array.from(uniquePacks)[0] : 'Mixed Packs';

                const leftSpace = previewCanvasWrap.getBoundingClientRect().left - 40;
                const maxDim = Math.max(240, Math.min(leftSpace, window.innerHeight * 0.78));
                const zoomScale = CanvasEngine.getPreviewScale(hit.cells, maxDim, inspectZoom);
                const atMax = zoomScale < inspectZoom - 0.01 || inspectZoom >= 12.0;
                if (zoomScale < inspectZoom) {
                    inspectZoom = Math.max(1.5, Math.round(zoomScale * 10) / 10);
                }

                tooltip.appendChild(buildInspectHeader(hit.title, hit.isSingle ? '#7ee87e' : '#ffd700', sourceText, zoomScale, atMax));

                const previewCanvas = CanvasEngine.renderCellsPreview(hit.cells, CanvasEngine.compositeCanvas, zoomScale);
                previewCanvas.style.border = '1px solid #444';
                previewCanvas.style.backgroundColor = '#1e1e1e';
                tooltip.appendChild(previewCanvas);
            } else if (hit.kind === 'extra') {
                const resolvedList = await Promise.all(hit.items.map(it => ImageLoader.resolveExtraAssignment(it.file)));
                const uniqueSources = new Set(resolvedList.map(r => r.sourceName));
                const sourceText = uniqueSources.size === 1 ? Array.from(uniqueSources)[0] : 'Mixed Packs';

                const baseW = hit.isStatic ? (hit.file === 'splats.png' ? 168 : 48) : (hit.isSingle ? (hit.initialScope ? 40 : 86) : 216);
                const maxZ = getMaxExtraZoom(baseW, 44, true);
                if (inspectZoom > maxZ) inspectZoom = maxZ;
                tooltip.appendChild(buildInspectHeader(hit.title, hit.isSingle ? '#7ee87e' : '#ffd700', sourceText, inspectZoom, inspectZoom >= maxZ));

                const firstRes = resolvedList[0];
                if (firstRes?.img) {
                    if (hit.isStatic) {
                        const isSplats = hit.file === 'splats.png';
                        const hPx = Math.round(48 * inspectZoom);
                        const wPx = isSplats ? Math.round(hPx * 3.5) : hPx;
                        tooltip.appendChild(el('img', { src: firstRes.url }, {
                            width: `${wPx}px`, height: `${hPx}px`, imageRendering: 'pixelated',
                            border: '1px solid #444', background: '#1e1e1e'
                        }));
                    } else if (hit.isSingle) {
                        const pxSize = `${Math.round(40 * inspectZoom)}px`;
                        const rowChildren = [];
                        if (hit.initialScope !== 'cooldown') {
                            const active = el('div', { className: 'tp-mixer-anim-active' }, { width: pxSize, height: pxSize });
                            setSafeBgUrl(active, firstRes.url);
                            rowChildren.push(active);
                        }
                        if (hit.initialScope !== 'active') {
                            const inactive = el('div', { className: 'tp-mixer-anim-inactive' }, { width: pxSize, height: pxSize });
                            setSafeBgUrl(inactive, firstRes.url);
                            rowChildren.push(inactive);
                        }
                        tooltip.appendChild(el('div', {}, { display: 'flex', gap: '6px', background: '#1e1e1e', border: '1px solid #444', padding: '4px' }, rowChildren));
                    } else {
                        const pxSize = `${Math.round(32 * inspectZoom)}px`;
                        const pairsRow = el('div', {}, { display: 'flex', gap: '8px', justifyContent: 'center' });
                        hit.items.forEach((it, idx) => {
                            const res = resolvedList[idx];
                            const col = el('div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' });
                            if (!res?.img) {
                                col.appendChild(el('div', { text: 'Default' }, {
                                    width: '114px', height: '60px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    background: '#1e1e1e', border: '1px dashed #444', fontSize: '10px', color: '#777'
                                }));
                            } else {
                                const a = el('div', { className: 'tp-mixer-anim-active' }, { width: pxSize, height: pxSize });
                                const b = el('div', { className: 'tp-mixer-anim-inactive' }, { width: pxSize, height: pxSize });
                                setSafeBgUrl(a, res.url);
                                setSafeBgUrl(b, res.url);
                                col.appendChild(el('div', {}, { display: 'flex', gap: '2px', background: '#1e1e1e', border: '1px solid #444', padding: '2px' }, [a, b]));
                            }
                            col.appendChild(el('span', { text: it.short }, { fontSize: '10px', color: '#aaa' }));
                            pairsRow.appendChild(col);
                        });
                        tooltip.appendChild(pairsRow);
                    }
                }
            }

            if (overBall) {
                tooltip.appendChild(el('div', { text: 'Drag ball to test collisions & speed wake' }, {
                    fontSize: '10px', color: '#888', textAlign: 'center'
                }));
            }

            tooltip.style.visibility = 'hidden';
            tooltip.style.display = 'flex';
            positionTooltip(e);
        }

        let previewWheelRaf = false;
        MapPreview.canvas.addEventListener('wheel', e => {
            if (!isInspectMode || !State.previewHoveredTarget) return;
            e.preventDefault();
            e.stopPropagation();
            const dir = e.deltaY < 0 ? 1 : -1;
            const step = e.shiftKey ? 2.0 : 0.5;
            if (e.shiftKey) bumpShiftWheelLock();
            const nextZoom = Math.max(1.5, Math.min(12.0, Math.round((inspectZoom + dir * step) * 2) / 2));
            if (nextZoom === inspectZoom) return;
            inspectZoom = nextZoom;

            const coords = { clientX: e.clientX, clientY: e.clientY };
            if (previewWheelRaf) return;
            previewWheelRaf = true;
            requestAnimationFrame(() => {
                previewWheelRaf = false;
                if (!isInspectMode || !State.previewHoveredTarget) return;
                const rect = MapPreview.canvas.getBoundingClientRect();
                const px = (coords.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
                const py = (coords.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
                const overBall = Boolean(MapPreview.findBallAt(px, py));
                renderPreviewInspectTooltip(State.previewHoveredTarget, overBall, coords);
            });
        }, { passive: false });

        MapPreview.canvas.addEventListener('mouseleave', () => {
            lastPreviewPointer = null;
            State.previewHoveredTarget = null;
            MapPreview.setHoveredTile(null);
            redrawMainCanvas();
            refreshAnimHighlights();
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
        });

        MapPreview.canvas.addEventListener('pointerdown', e => {
            if (e.button !== 0) return;
            cachedPreviewRect = MapPreview.canvas.getBoundingClientRect();
            const rect = cachedPreviewRect;
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
            pointerDownPos = { x: e.clientX, y: e.clientY };
            isDraggingPreview = false;
            suppressNextClick = false;
            pendingDragBall = (StampMode.isActive || e.altKey) ? null : MapPreview.findBallAt(px, py);
            pendingDragOffset = pendingDragBall ? { x: px - pendingDragBall.x, y: py - pendingDragBall.y } : null;
            if (pendingDragBall) MapPreview.canvas.setPointerCapture(e.pointerId);
        });

        MapPreview.canvas.addEventListener('pointermove', e => {
            const rect = getPreviewRect();
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);

            if (pointerDownPos && !isDraggingPreview) {
                if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) >= 5) {
                    isDraggingPreview = true;
                    suppressNextClick = true;
                    State.previewHoveredTarget = null;
                    MapPreview.setHoveredTile(null);
                    redrawMainCanvas();
                    refreshAnimHighlights();
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    if (pendingDragBall && pendingDragOffset) {
                        MapPreview.beginBallDrag(pendingDragBall, pendingDragBall.x + pendingDragOffset.x, pendingDragBall.y + pendingDragOffset.y);
                        MapPreview.canvas.style.cursor = 'grabbing';
                    }
                }
            }

            if (MapPreview.isDraggingBall) {
                MapPreview.updateBallDrag(px, py);
                syncResetBallsBtn();
                return;
            }

            lastPreviewPointer = { clientX: e.clientX, clientY: e.clientY, shiftKey: e.shiftKey };
            updatePreviewHover(e);
        });

        const endPreviewPointer = e => {
            if (e?.pointerId !== undefined && MapPreview.canvas.hasPointerCapture?.(e.pointerId)) {
                MapPreview.canvas.releasePointerCapture(e.pointerId);
            }
            if (MapPreview.isDraggingBall) {
                MapPreview.endBallDrag();
                syncResetBallsBtn();
                MapPreview.canvas.style.cursor = 'pointer';
            }
            pendingDragBall = null;
            pendingDragOffset = null;
            pointerDownPos = null;
            isDraggingPreview = false;
        };

        MapPreview.canvas.addEventListener('pointerup', endPreviewPointer);
        MapPreview.canvas.addEventListener('pointercancel', endPreviewPointer);
        MapPreview.canvas.addEventListener('lostpointercapture', endPreviewPointer);

        MapPreview.canvas.addEventListener('click', e => {
            e.stopPropagation();
            if (suppressNextClick) {
                suppressNextClick = false;
                return;
            }
            State.isShiftHeld = e.shiftKey;
            const rect = MapPreview.canvas.getBoundingClientRect();
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
            const hit = MapPreview.getHitTarget(px, py, StampMode.isActive ? !State.isShiftHeld : State.isShiftHeld);
            if (!hit) return;

            State.previewHoveredTarget = null;
            MapPreview.setHoveredTile(null);
            redrawMainCanvas();
            refreshAnimHighlights();
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';

            if (hit.kind === 'cells') {
                if (StampMode.isActive) {
                    StampMode.stampTarget({ kind: 'cells', title: hit.title, cells: hit.cells }, { x: e.clientX, y: e.clientY });
                    return;
                }
                if (e.altKey) {
                    triggerAltClone({ kind: 'cells', title: hit.title, cells: hit.cells }, { x: e.clientX, y: e.clientY });
                    return;
                }
                if (RecolorBar.isToolMode) {
                    RecolorBar.openForTarget({ kind: 'cells', id: hit.id, title: hit.title, cells: hit.cells }, { x: e.clientX, y: e.clientY });
                    return;
                }
                Dialogs.openCellsPickerSubwindow(
                    hit.id,
                    hit.title,
                    hit.cells,
                    () => syncAllUI(true),
                    () => RecolorBar.openForTarget({ kind: 'cells', id: hit.id, title: hit.title, cells: hit.cells })
                );
            } else if (hit.kind === 'extra') {
                if (StampMode.isActive) {
                    StampMode.stampTarget({ kind: 'extra', title: hit.title, items: hit.items, scope: hit.initialScope || null }, { x: e.clientX, y: e.clientY });
                    return;
                }
                if (e.altKey) {
                    triggerAltClone({ kind: 'extra', title: hit.title, items: hit.items, scope: hit.initialScope || null }, { x: e.clientX, y: e.clientY });
                    return;
                }
                if (RecolorBar.isToolMode) {
                    RecolorBar.openForTarget({ kind: 'extra', title: hit.title, items: hit.items, initialScope: hit.initialScope }, { x: e.clientX, y: e.clientY });
                    return;
                }
                Dialogs.openExtraPickerSubwindow(
                    hit.title,
                    hit.items,
                    hit.isStatic,
                    () => syncAllUI(true),
                    () => RecolorBar.openForTarget({ kind: 'extra', title: hit.title, items: hit.items, initialScope: hit.initialScope })
                );
            }
        });

        MapPreview.canvas.addEventListener('contextmenu', e => {
            e.preventDefault();
            e.stopPropagation();
            if (StampMode.isActive) {
                StampMode.exit();
                return;
            }
            if (RecolorBar.isArmed) {
                RecolorBar.setToolMode(false);
                return;
            }
            State.isShiftHeld = e.shiftKey;
            const rect = MapPreview.canvas.getBoundingClientRect();
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
            const hit = MapPreview.getHitTarget(px, py, State.isShiftHeld);
            if (!hit) return;

            State.previewHoveredTarget = null;
            MapPreview.setHoveredTile(null);
            redrawMainCanvas();
            refreshAnimHighlights();
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';

            if (hit.kind === 'cells') {
                RecolorBar.openForTarget({ kind: 'cells', id: hit.id, title: hit.title, cells: hit.cells }, { x: e.clientX, y: e.clientY });
            } else if (hit.kind === 'extra') {
                RecolorBar.openForTarget({ kind: 'extra', title: hit.title, items: hit.items, initialScope: hit.initialScope }, { x: e.clientX, y: e.clientY });
            }
        });

        const TABLET_FULL_W = MapPreview.canvas.width + 26;

        const previewTabletBody = el('div', {}, {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '6px',
            width: `${TABLET_FULL_W}px`,
            backgroundColor: '#23262f',
            backgroundImage: 'linear-gradient(175deg, #2a2e38 0%, #1e2129 100%)',
            borderTop: '1px solid #4c5263',
            borderRight: '1px solid #16181f',
            borderBottom: '1px solid #12141a',
            borderLeft: 'none',
            borderRadius: '0 6px 6px 0',
            padding: '10px 10px 9px 14px',
            boxShadow: [
                'inset 12px 0 18px -8px rgba(0, 0, 0, 0.95)',
                'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                'inset 0 -1px 0 rgba(0, 0, 0, 0.6)',
                '14px 18px 38px rgba(0, 0, 0, 0.85)'
            ].join(', '),
            boxSizing: 'border-box',
            flexShrink: '0'
        }, [previewHeader, previewCanvasWrap, previewCaption]);

        const rightPreviewPane = el('div', {}, {
            display: 'flex',
            justifyContent: 'flex-end',
            overflow: 'hidden',
            flexShrink: '0',
            padding: '18px 0 24px 0',
            margin: '-18px 0 -24px 0',
            maxWidth: '0px',
            opacity: '0',
            pointerEvents: 'none',
            transition: 'max-width 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease 0.16s'
        }, [previewTabletBody]);

        const gripChevron = el('span', { text: isPreviewOpenInit ? '◂' : '▸' }, {
            fontSize: '11px',
            fontWeight: '700',
            color: '#c2c9db',
            lineHeight: '1',
            pointerEvents: 'none',
            textShadow: '0 1px 2px rgba(0, 0, 0, 0.9)'
        });

        const knurledPad = el('div', {}, {
            width: '10px',
            height: '96px',
            borderRadius: '3px',
            backgroundColor: '#16181f',
            backgroundImage: [
                'radial-gradient(rgba(255, 255, 255, 0.34) 1px, transparent 1px)',
                'radial-gradient(rgba(255, 255, 255, 0.24) 1px, transparent 1px)'
            ].join(', '),
            backgroundSize: '4px 4px',
            backgroundPosition: '0 0, 2px 2px',
            border: '1px solid #0b0c10',
            boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.92), 0 1px 0 rgba(255, 255, 255, 0.14)',
            pointerEvents: 'none'
        });

        const tabletGripTab = el('div', {
            title: isPreviewOpenInit ? 'Click or swipe left to retract Live Map Preview' : 'Click or swipe right to pull out Live Map Preview'
        }, {
            position: 'relative',
            zIndex: '3',
            width: '21px',
            height: '148px',
            marginLeft: '-2px',
            borderRadius: '0 10px 10px 0',
            backgroundColor: '#282c36',
            backgroundImage: 'linear-gradient(90deg, #21242d 0%, #353a47 42%, #262a34 100%)',
            borderTop: '1px solid #6b7388',
            borderRight: '1px solid #14161d',
            borderBottom: '1px solid #101217',
            borderLeft: '1px solid #181a22',
            boxShadow: [
                '6px 10px 22px rgba(0, 0, 0, 0.85)',
                'inset 0 1px 0 rgba(255, 255, 255, 0.26)',
                'inset -1px 0 0 rgba(255, 255, 255, 0.1)',
                'inset 0 -1px 2px rgba(0, 0, 0, 0.65)'
            ].join(', '),
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '7px',
            cursor: 'grab',
            pointerEvents: 'auto',
            flexShrink: '0',
            userSelect: 'none',
            touchAction: 'none'
        }, [gripChevron, knurledPad]);

        tabletGripTab.addEventListener('mouseenter', () => {
            gripChevron.style.color = '#ffd700';
            tabletGripTab.style.borderColor = '#6b738a';
        });
        tabletGripTab.addEventListener('mouseleave', () => {
            gripChevron.style.color = '#c2c9db';
            tabletGripTab.style.borderTopColor = '#6b7388';
            tabletGripTab.style.borderRightColor = '#14161d';
            tabletGripTab.style.borderBottomColor = '#101217';
            tabletGripTab.style.borderLeftColor = '#181a22';
        });

        const syncPreviewVisibility = async open => {
            isPreviewOpen = open;
            invalidateCanvasRects(360);
            syncPreviewButtonStyle();
            StampMode.syncLayout(isInspectMode);
            gripChevron.textContent = open ? '◂' : '▸';
            tabletGripTab.title = open
                ? 'Click or swipe left to retract Live Map Preview'
            : 'Click or swipe right to pull out Live Map Preview';
            try { localStorage.setItem(Config.PREVIEW_OPEN_KEY, String(open)); } catch (_) {}
            if (open) {
                await MapPreview.refreshExtras();
                MapPreview.render();
                MapPreview.startLoop();
                rightPreviewPane.style.transition = 'max-width 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.12s ease 0s';
                rightPreviewPane.style.maxWidth = `${TABLET_FULL_W}px`;
                rightPreviewPane.style.opacity = '1';
                rightPreviewPane.style.pointerEvents = 'auto';
            } else {
                rightPreviewPane.style.transition = 'max-width 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.14s ease 0.20s';
                rightPreviewPane.style.maxWidth = '0px';
                rightPreviewPane.style.opacity = '0';
                rightPreviewPane.style.pointerEvents = 'none';
                MapPreview.stopLoop();
            }
        };

        let gripDrag = null;
        tabletGripTab.addEventListener('pointerdown', e => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.stopPropagation();
            gripDrag = {
                startX: e.clientX,
                startOpen: isPreviewOpen,
                moved: false,
                lastRatio: isPreviewOpen ? 1 : 0
            };
            tabletGripTab.style.cursor = 'grabbing';
            tabletGripTab.setPointerCapture(e.pointerId);
        });

        tabletGripTab.addEventListener('pointermove', async e => {
            if (!gripDrag) return;
            const dx = e.clientX - gripDrag.startX;
            if (!gripDrag.moved && Math.abs(dx) >= 6) {
                gripDrag.moved = true;
                rightPreviewPane.style.transition = 'none';
                rightPreviewPane.style.opacity = '1';
                if (!gripDrag.startOpen) {
                    await MapPreview.refreshExtras();
                    MapPreview.render();
                    MapPreview.startLoop();
                }
            }
            if (!gripDrag.moved) return;

            const baseW = gripDrag.startOpen ? TABLET_FULL_W : 0;
            const curW = Math.max(0, Math.min(TABLET_FULL_W, baseW + dx));
            const ratio = curW / TABLET_FULL_W;
            gripDrag.lastRatio = ratio;
            rightPreviewPane.style.maxWidth = `${Math.round(curW)}px`;
            StampMode.redrawConduit();
        });

        endGripSwipe = e => {
            if (!gripDrag) return;
            if (e?.pointerId !== undefined && tabletGripTab.hasPointerCapture?.(e.pointerId)) {
                tabletGripTab.releasePointerCapture(e.pointerId);
            }
            const { moved, startOpen, lastRatio } = gripDrag;
            gripDrag = null;
            tabletGripTab.style.cursor = 'grab';

            if (!moved) {
                syncPreviewVisibility(!startOpen);
                return;
            }
            const nextOpen = startOpen ? (lastRatio > 0.78) : (lastRatio > 0.18);
            syncPreviewVisibility(nextOpen);
        };
        tabletGripTab.addEventListener('pointerup', endGripSwipe);
        tabletGripTab.addEventListener('pointercancel', endGripSwipe);
        tabletGripTab.addEventListener('lostpointercapture', endGripSwipe);

        previewToggleBtn.addEventListener('click', () => syncPreviewVisibility(!isPreviewOpen));
        previewToggleBtn.addEventListener('contextmenu', e => {
            e.preventDefault();
            e.stopPropagation();
            if (!isPreviewOpen) syncPreviewVisibility(true);
            MapPreview.setCluttered(!MapPreview.isCluttered);
            syncClutterButtons();
            if (typeof previewToggleBtn.animate === 'function') {
                previewToggleBtn.animate([
                    { transform: 'scale(0.95)', filter: 'brightness(1.45)', boxShadow: 'inset 3px 3px 6px rgba(0, 0, 0, 0.92), 0 0 10px 1px rgba(255, 215, 0, 0.55)' },
                    { transform: 'scale(1)', filter: 'brightness(1)', boxShadow: 'inset 3px 3px 6px rgba(0, 0, 0, 0.92), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.78), inset -1px -1px 0 rgba(255, 215, 0, 0.35)' }
                ], { duration: 170, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
            }
        });

        modal.append(leftPane);

        const workshopAssembly = el('div', {}, {
            position: 'relative',
            zIndex: '2',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            flexShrink: '0',
            maxWidth: '98vw',
            maxHeight: '96vh',
            pointerEvents: 'none'
        }, [
            el('div', {}, { position: 'relative', zIndex: '5', display: 'flex', maxHeight: '96vh', pointerEvents: 'auto' }, [modalBevelShell, StampMode.drawer]),
            el('div', {}, { position: 'relative', zIndex: '1', marginLeft: '-3px', display: 'flex', alignItems: 'center' }, [rightPreviewPane]),
            tabletGripTab,
            StampMode.spacer
        ]);

        workshopAssembly.style.visibility = 'hidden';
        StampMode.conduit.style.visibility = 'hidden';
        backdrop.append(workshopAssembly, StampMode.conduit);
        document.body.appendChild(backdrop);

        const resolveDraftTarget = draftKey => {
            if (!draftKey) return null;
            if (draftKey.startsWith('cells:')) {
                const coords = draftKey.slice(6).split(';').filter(Boolean).map(s => s.split(',').map(Number));
                if (!coords.length) return null;
                if (coords.length === 1) {
                    const [x, y] = coords[0];
                    const title = Config.SINGLE_TILE_NAMES[`${x},${y}`]
                    || (x < 12 ? `Wall Tile (Row ${y + 1}, Col ${x + 1})` : `Tile (Row ${y + 1}, Col ${x + 1})`);
                    return { kind: 'cells', id: `single_${x}_${y}`, title, cells: coords };
                }
                const matchedGroup = Config.EXACT_GROUPS.find(g => g.cells.length === coords.length && g.cells.every(([gx, gy]) => coords.some(([cx, cy]) => cx === gx && cy === gy)));
                return { kind: 'cells', id: matchedGroup?.id || 'custom_cells', title: matchedGroup?.name || 'Custom Selection', cells: coords };
            }
            if (draftKey.startsWith('extra:')) {
                const files = draftKey.slice(6).split(';').filter(Boolean);
                if (!files.length) return null;
                const matchedAnim = Config.ANIMATED_GROUPS.find(g => g.items.length === files.length && g.items.every(it => files.includes(it.file)));
                if (matchedAnim) return { kind: 'extra', title: matchedAnim.name, items: matchedAnim.items };
                const allExtras = Config.ALL_EXTRA_ITEMS;
                const items = files.map(f => allExtras.find(it => it.file === f)).filter(Boolean);
                if (!items.length) return null;
                return { kind: 'extra', title: items.length === 1 ? items[0].label : 'Extras', items };
            }
            return null;
        };

        await syncAllUI(false);
        HistoryManager.push();
        if (initialShare && (typeof initialShare === 'string' || typeof initialShare.code === 'string')) {
            const shareObj = typeof initialShare === 'string' ? { code: initialShare, name: null } : initialShare;
            const res = await Dialogs.applyMixShareCode(shareObj.code, () => syncAllUI(true), shareObj.name);
            if (!res.ok) {
                showWorkshopNotice(res.error);
            } else {
                const resolvedName = shareObj.name || State.presetBaseline?.name || null;
                const saveSharedBtn = el('button', {
                    type: 'button',
                    className: 'tp-btn tp-btn-primary',
                    text: 'Save Preset...'
                }, { padding: '2px 8px', fontSize: '11px', flexShrink: '0' });
                saveSharedBtn.addEventListener('click', e => {
                    e.stopPropagation();
                    delete workshopNotice.dataset.isShareBanner;
                    workshopNotice.style.display = 'none';
                    Dialogs.openPresetsDialog(() => syncAllUI(true), showWorkshopNotice, StampMode.enter, resolvedName);
                });
                const dismissShareBtn = el('button', {
                    type: 'button',
                    text: '✕',
                    title: 'Dismiss'
                }, {
                    background: 'none', border: 'none', color: '#bbb', cursor: 'pointer',
                    padding: '0 2px 0 4px', fontSize: '12px', lineHeight: '1', flexShrink: '0'
                });
                dismissShareBtn.addEventListener('click', e => {
                    e.stopPropagation();
                    delete workshopNotice.dataset.isShareBanner;
                    workshopNotice.style.display = 'none';
                });
                const shareActions = el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: '0' }, [saveSharedBtn, dismissShareBtn]);

                const labelPart = resolvedName ? `"${resolvedName}"` : 'shared mix';
                const warnDetail = res.warnings?.length ? ` — ${res.warnings.join(' ')}` : ' — modify freely or save as a preset.';
                workshopNotice.dataset.isShareBanner = 'true';
                showWorkshopNotice(`Loaded ${labelPart} from URL${warnDetail}`, shareActions, 0);
                if (ShareCodec.findImgurUrls().length > 0) {
                    const mirrorInlineBtn = el('button', {
                        type: 'button',
                        className: 'tp-btn',
                        text: '☁ Mirror Imgur'
                    }, { padding: '2px 7px', fontSize: '11px', flexShrink: '0', color: '#8ecae6' });
                    mirrorInlineBtn.addEventListener('click', async ev => {
                        ev.stopPropagation();
                        mirrorInlineBtn.disabled = true;
                        const mRes = await ShareCodec.mirrorImgurAssetsToCatbox(m => { mirrorInlineBtn.textContent = `⏳ ${m}`; });
                        if (mRes.ok) {
                            await syncAllUI(true);
                            showWorkshopNotice('✓ Mirrored Imgur links to Catbox and updated mix.', saveSharedBtn, 0);
                        } else {
                            mirrorInlineBtn.disabled = false;
                            mirrorInlineBtn.textContent = '☁ Mirror Imgur';
                        }
                    });
                    shareActions.insertBefore(mirrorInlineBtn, saveSharedBtn);
                }
            }
        }
        syncUndoRedoButtons();
        workshopAssembly.style.visibility = 'visible';
        StampMode.conduit.style.visibility = 'visible';
        StampMode.redrawConduit();
        positionModeStripTaps();
        syncFooterLegend();

        const conduitResizeObs = new ResizeObserver(() => {
            cachedMainRect = null;
            cachedPreviewRect = null;
            StampMode.redrawConduit();
        });
        conduitResizeObs.observe(modal);
        modal.addEventListener('scroll', () => StampMode.redrawConduit(), { passive: true });

        const draftKeys = Object.keys(State.recolorDrafts || {});
        if (draftKeys.length > 0) {
            const latestKey = draftKeys[draftKeys.length - 1];
            const target = resolveDraftTarget(latestKey);
            if (target) {
                const extraCount = draftKeys.length > 1 ? ` (+${draftKeys.length - 1} more)` : '';
                const discardLink = el('button', {
                    type: 'button',
                    text: draftKeys.length > 1 ? 'Discard All' : 'Discard',
                    title: 'Clear saved recolor draft(s)'
                }, {
                    background: 'none', border: 'none', color: '#ff9e80', cursor: 'pointer',
                    padding: '0 2px', textDecoration: 'underline', fontSize: '11px', fontWeight: '600', flexShrink: '0'
                });
                discardLink.addEventListener('click', e => {
                    e.stopPropagation();
                    delete workshopNotice.dataset.isDraftBanner;
                    State.recolorDrafts = {};
                    Storage.saveState();
                    workshopNotice.onclick = null;
                    workshopNotice.style.display = 'none';
                    if (workshopNoticeTimer) clearTimeout(workshopNoticeTimer);
                });

                const dismissLink = el('button', {
                    type: 'button',
                    text: '✕',
                    title: 'Hide banner (keeps draft saved)'
                }, {
                    background: 'none', border: 'none', color: '#bbb', cursor: 'pointer',
                    padding: '0 2px 0 6px', fontSize: '12px', lineHeight: '1', flexShrink: '0'
                });
                dismissLink.addEventListener('click', e => {
                    e.stopPropagation();
                    delete workshopNotice.dataset.isDraftBanner;
                    workshopNotice.onclick = null;
                    workshopNotice.style.display = 'none';
                });

                const rightActions = el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: '0' }, [discardLink, dismissLink]);

                workshopNotice.dataset.isDraftBanner = 'true';
                showWorkshopNotice(
                    `Unsaved recolor draft for "${target.title}"${extraCount} — click to resume.`,
                    rightActions,
                    0
                );
                workshopNotice.onclick = () => {
                    delete workshopNotice.dataset.isDraftBanner;
                    workshopNotice.onclick = null;
                    workshopNotice.style.display = 'none';
                    if (workshopNoticeTimer) clearTimeout(workshopNoticeTimer);
                    RecolorBar.openForTarget(target);
                };
            }
        }
        if (isPreviewOpen) {
            setTimeout(() => {
                if (!isPoweringOff && isPreviewOpen) syncPreviewVisibility(true);
            }, 90);
        }
        Storage.seedUrlCacheFromPresets().then(() => syncUploadStatusPill());
    }

    async function quickApplyPresetHeadless(preset, statusSelect) {
        if (!preset || !preset.code) return;
        const placeholderOpt = statusSelect.querySelector('option[value=""]');
        const setStatus = txt => { if (placeholderOpt) placeholderOpt.textContent = txt; };

        statusSelect.disabled = true;
        setStatus(`⏳ Applying "${preset.name}"...`);

        try {
            if (!State.packs.length) {
                const texDoc = await ImageLoader.getTexturesDoc();
                State.packs = ImageLoader.discoverPacksFromPage(texDoc);
            }
            if (!State.packs.length) {
                setStatus('⚠️ Packs still loading...');
                setTimeout(() => { setStatus('⚡ Apply Preset...'); statusSelect.disabled = false; }, 1800);
                return;
            }

            await Storage.seedUrlCacheFromPresets();
            const res = await Dialogs.applyMixShareCode(preset.code, null, preset.name);
            if (!res.ok) {
                setStatus('⚠️ Invalid preset');
                setTimeout(() => { setStatus('⚡ Apply Preset...'); statusSelect.disabled = false; }, 1800);
                return;
            }

            CanvasEngine.rebuildComposite();
            Storage.saveState();

            const entries = await Dialogs.gatherExportableEntries();
            const unhosted = entries.filter(x => x.needsUpload);

            if (unhosted.length > 0) {
                if (typeof GM_xmlhttpRequest !== 'function') {
                    setStatus('⚠️ Needs URL — opening...');
                    await openMixerModal({ code: preset.code, name: preset.name });
                    setStatus('⚡ Apply Preset...');
                    statusSelect.disabled = false;
                    return;
                }
                for (let i = 0; i < unhosted.length; i++) {
                    const entry = unhosted[i];
                    setStatus(`☁ Hosting ${i + 1}/${unhosted.length}...`);
                    const blob = await entry.getBlob();
                    const up = await ImageLoader.uploadBlobToHost(blob, entry.filename, null, async catboxUrl => {
                        await Storage.applyBackgroundCatboxUpgrade(entry, catboxUrl, { resubmitProfile: true });
                        if (entry.filename === 'tiles.png') {
                            const allPresets = Storage.getPresets();
                            const targetPreset = allPresets.find(p => !p.sampleId && (p.code === preset.code || p.name === preset.name));
                            if (targetPreset && targetPreset.customTilesUrl !== catboxUrl) {
                                targetPreset.customTilesUrl = catboxUrl;
                                delete targetPreset.noCustomUrl;
                                Storage.setPresets(allPresets);
                            }
                        }
                    });
                    if (!up.ok) {
                        setStatus('⚠️ Upload failed');
                        setTimeout(() => { setStatus('⚡ Apply Preset...'); statusSelect.disabled = false; }, 2000);
                        return;
                    }
                    entry.resolvedUrl = up.url;
                    if (entry.hash) Storage.saveCachedUrlForHash(entry.hash, up.url);
                    if (entry.filename === 'tiles.png') {
                        await Storage.upgradeMatchingPresetWithUrl(up.url);
                        const allPresets = Storage.getPresets();
                        const targetPreset = allPresets.find(p => !p.sampleId && (p.code === preset.code || p.name === preset.name));
                        if (targetPreset && targetPreset.customTilesUrl !== up.url) {
                            targetPreset.customTilesUrl = up.url;
                            delete targetPreset.noCustomUrl;
                            Storage.setPresets(allPresets);
                        }
                    }
                }
            }

            setStatus('✓ Applying...');
            const fieldValues = {};
            for (const entry of entries) {
                fieldValues[entry.formLabel] = entry.resolvedUrl || entry.fallbackUrl || '';
            }
            await ProfileSync.submitFieldValues(fieldValues);

            try { localStorage.setItem('tp_rpg_mixer_active_name_v1', preset.name); } catch (_) {}
            statusSelect.dataset.activePresetName = preset.name;
            setStatus(`✓ ${preset.name}`);
            statusSelect.style.color = '#8ce68c';
            const grp = statusSelect.parentElement;
            if (grp) {
                grp.style.backgroundColor = '#1b2b20';
                grp.style.backgroundImage = 'linear-gradient(155deg, #24382a 0%, #16241b 100%)';
                grp.style.borderTopColor = '#66b560';
                grp.style.borderLeftColor = '#549c4f';
                grp.style.borderRightColor = '#142912';
                grp.style.borderBottomColor = '#0f1f0e';
            }
            statusSelect.disabled = false;
        } catch (_) {
            setStatus('⚠️ Apply error');
            setTimeout(() => {
                setStatus('⚡ Apply Preset...');
                statusSelect.disabled = false;
            }, 1800);
        }
    }

    function injectLauncherButton() {
        if (document.getElementById('tp-rpg-mixer-btn')) return;


        UIHelpers.injectStyles();

        const selectLabelText = UIHelpers.el('span', { text: '⚡ Apply Preset...' }, {
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
        });
        const selectChevron = UIHelpers.el('span', { text: '▾' }, {
            fontSize: '11px',
            opacity: '0.85',
            flexShrink: '0'
        });
        const selectInnerRow = UIHelpers.el('span', {}, {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            width: '100%',
            transition: 'transform 0.06s ease',
            pointerEvents: 'none'
        }, [selectLabelText, selectChevron]);

        const presetSelect = UIHelpers.el('select', {
            id: 'tp-rpg-preset-quick-select',
            className: 'tp-no-shift',
            title: 'Instantly apply a saved preset to your TagPro profile (shows expanded groups from Mix Presets)'
        }, {
            colorScheme: 'dark',
            position: 'absolute',
            inset: '-1px',
            width: 'calc(100% + 2px)',
            height: 'calc(100% + 2px)',
            opacity: '0',
            margin: '0',
            padding: '0',
            border: 'none',
            fontFamily: 'sans-serif',
            fontSize: '13px',
            cursor: 'pointer',
            zIndex: '4'
        });

        const selectKeycapWrap = UIHelpers.el('div', { className: 'tp-btn' }, {
            display: 'inline-flex',
            alignItems: 'center',
            height: '31px',
            minWidth: '136px',
            maxWidth: '195px',
            padding: '0 10px',
            borderRadius: '4px 0 0 4px',
            boxSizing: 'border-box',
            fontFamily: 'sans-serif',
            fontSize: '13px',
            fontWeight: '600',
            color: '#e6e9f2',
            position: 'relative',
            zIndex: '1'
        }, [selectInnerRow, presetSelect]);

        const browseIconSpan = UIHelpers.el('span', { text: '▦' }, {
            display: 'inline-block',
            transition: 'transform 0.06s ease',
            pointerEvents: 'none'
        });
        const browsePresetsBtn = UIHelpers.el('button', {
            type: 'button',
            className: 'tp-btn',
            title: 'Browse & apply presets visually'
        }, {
            color: '#ffd700',
            borderRadius: '0 4px 4px 0',
            marginLeft: '-1px',
            height: '31px',
            boxSizing: 'border-box',
            padding: '0 10px',
            fontSize: '13px',
            lineHeight: '1',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            zIndex: '1'
        }, [browseIconSpan]);
        browsePresetsBtn.addEventListener('click', () => {
            if (presetSelect.disabled) return;
            Dialogs.openPresetsVisualPickerSubwindow(chosen => quickApplyPresetHeadless(chosen, presetSelect));
        });

        const quickPresetGroup = UIHelpers.el('div', { id: 'tp-rpg-quick-group' }, {
            display: 'inline-flex',
            alignItems: 'stretch',
            height: '31px',
            boxSizing: 'border-box',
            borderRadius: '4px',
            boxShadow: '1px 2px 8px rgba(0, 0, 0, 0.5)'
        }, [selectKeycapWrap, browsePresetsBtn]);

        let isQuickAppliedTheme = false;
        const applyQuickGroupTheme = isApplied => {
            isQuickAppliedTheme = Boolean(isApplied);
            selectKeycapWrap.classList.remove('tp-btn-latched', 'tp-btn-green');
            browsePresetsBtn.classList.remove('tp-btn-latched', 'tp-btn-green');
            selectInnerRow.style.transform = '';
            browseIconSpan.style.transform = '';
            const labelColor = isQuickAppliedTheme ? '#8ce68c' : '#e6e9f2';
            selectLabelText.style.color = labelColor;
            selectChevron.style.color = labelColor;
        };

        const setKeycapPressed = (capEl, innerEl, pressed) => {
            if (presetSelect.disabled) return;
            capEl.classList.toggle('tp-btn-latched', pressed);
            capEl.style.zIndex = pressed ? '2' : '1';
            if (pressed) {
                capEl.style.backgroundColor = '#181a20';
                capEl.style.backgroundImage = 'linear-gradient(155deg, #16181e 0%, #22252e 100%)';
                capEl.style.borderTopColor = '#0c0d11';
                capEl.style.borderLeftColor = '#0c0d11';
                capEl.style.borderRightColor = '#687187';
                capEl.style.borderBottomColor = '#687187';
                capEl.style.boxShadow = 'inset 3px 3px 6px rgba(0, 0, 0, 0.94), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.85), inset -1px -1px 0 rgba(255, 255, 255, 0.22), 1px 1px 0 rgba(255, 255, 255, 0.16)';
                innerEl.style.transform = 'translate(1.5px, 1.5px)';
            } else {
                capEl.style.backgroundColor = '';
                capEl.style.backgroundImage = '';
                capEl.style.borderTopColor = '';
                capEl.style.borderLeftColor = '';
                capEl.style.borderRightColor = '';
                capEl.style.borderBottomColor = '';
                capEl.style.boxShadow = '';
                innerEl.style.transform = '';
            }
        };

        presetSelect.addEventListener('pointerdown', () => setKeycapPressed(selectKeycapWrap, selectInnerRow, true));
        presetSelect.addEventListener('pointerup', () => setKeycapPressed(selectKeycapWrap, selectInnerRow, false));
        presetSelect.addEventListener('pointerleave', () => setKeycapPressed(selectKeycapWrap, selectInnerRow, false));
        presetSelect.addEventListener('pointercancel', () => setKeycapPressed(selectKeycapWrap, selectInnerRow, false));
        presetSelect.addEventListener('blur', () => setKeycapPressed(selectKeycapWrap, selectInnerRow, false));

        browsePresetsBtn.addEventListener('pointerdown', () => setKeycapPressed(browsePresetsBtn, browseIconSpan, true));
        browsePresetsBtn.addEventListener('pointerup', () => setKeycapPressed(browsePresetsBtn, browseIconSpan, false));
        browsePresetsBtn.addEventListener('pointerleave', () => setKeycapPressed(browsePresetsBtn, browseIconSpan, false));
        browsePresetsBtn.addEventListener('pointercancel', () => setKeycapPressed(browsePresetsBtn, browseIconSpan, false));
        browsePresetsBtn.addEventListener('blur', () => setKeycapPressed(browsePresetsBtn, browseIconSpan, false));

        let showMinimizedInQuickSelect = false;

        const populateQuickPresets = () => {
            if (presetSelect.disabled) return;
            const list = Storage.getPresets();
            const meta = Storage.getPresetGroups();
            const sampleGroupName = Config.SAMPLE_GROUP_NAME || 'Samples';
            const samplesHidden = Storage.isSamplesHidden();
            const isSampleShadowed = item => Storage.isSamplePresetShadowed(item, list);

            presetSelect.innerHTML = '';
            presetSelect.appendChild(UIHelpers.el('option', { value: '', text: '⚡ Apply Preset...' }, {
                backgroundColor: '#1a1d24', color: '#8ce68c', fontWeight: '700'
            }));

            const renderedIndices = new Set();
            let visibleCount = 0;
            let minimizedGroupCount = 0;
            let totalEligibleCount = 0;

            meta.order.forEach(groupName => {
                if (groupName === sampleGroupName && samplesHidden) return;
                const items = list
                .map((item, idx) => ({ item, idx }))
                .filter(({ item }) => (item.group || 'General') === groupName && !isSampleShadowed(item));
                if (!items.length) return;
                totalEligibleCount += items.length;

                const isCollapsed = Boolean(meta.collapsed?.[groupName]);
                if (isCollapsed) {
                    minimizedGroupCount++;
                    if (!showMinimizedInQuickSelect) {
                        items.forEach(({ idx }) => renderedIndices.add(idx));
                        return;
                    }
                }

                const isFav = groupName === 'Favorites';
                const groupLabel = (isFav ? '★ Favorites' : groupName) + (isCollapsed ? ' (minimized)' : '');
                const optGroup = UIHelpers.el('optgroup', {
                    label: groupLabel
                }, {
                    backgroundColor: '#16181f',
                    color: isFav ? '#ffd700' : '#9aa2b8',
                    fontWeight: '700'
                });
                items.forEach(({ item, idx }) => {
                    renderedIndices.add(idx);
                    visibleCount++;
                    optGroup.appendChild(UIHelpers.el('option', { value: String(idx), text: item.name }, {
                        backgroundColor: '#1e212a', color: '#e5e8f0', fontWeight: '400'
                    }));
                });
                presetSelect.appendChild(optGroup);
            });

            list.forEach((item, idx) => {
                if (renderedIndices.has(idx)) return;
                if ((item.group || 'General') === sampleGroupName && samplesHidden) return;
                if (isSampleShadowed(item)) return;
                totalEligibleCount++;
                visibleCount++;
                presetSelect.appendChild(UIHelpers.el('option', { value: String(idx), text: item.name }, {
                    backgroundColor: '#1e212a', color: '#e5e8f0', fontWeight: '400'
                }));
            });

            if (minimizedGroupCount > 0) {
                const toggleText = showMinimizedInQuickSelect
                ? '▾ Hide minimized groups'
                : `▸ Show minimized groups (${minimizedGroupCount})`;
                presetSelect.appendChild(UIHelpers.el('option', {
                    value: '__toggle_minimized__',
                    text: toggleText
                }, {
                    backgroundColor: '#16181f',
                    color: '#8ecae6',
                    fontStyle: 'italic',
                    fontWeight: '600'
                }));
            }

            quickPresetGroup.style.display = (visibleCount > 0 || totalEligibleCount > 0) ? 'inline-flex' : 'none';
        };

        const getIdleLabel = () => presetSelect.dataset.activePresetName
        ? `✓ ${presetSelect.dataset.activePresetName}`
            : '⚡ Apply Preset...';

        const origPopulate = populateQuickPresets;
        const syncQuickSelectLabel = () => {
            origPopulate();
            const lbl = getIdleLabel();
            const firstOpt = presetSelect.querySelector('option[value=""]');
            if (firstOpt) firstOpt.textContent = lbl;
            selectLabelText.textContent = lbl;
        };
        const labelObserver = new MutationObserver(() => {
            const firstOpt = presetSelect.querySelector('option[value=""]');
            if (firstOpt && firstOpt.textContent) selectLabelText.textContent = firstOpt.textContent;
        });
        labelObserver.observe(presetSelect, { childList: true, subtree: true, characterData: true });

        window.addEventListener('tp-workshop-profile-applied', e => {
            const nextName = (e?.detail?.name || '').trim();
            if (nextName) {
                presetSelect.dataset.activePresetName = nextName;
                applyQuickGroupTheme(true);
            } else {
                delete presetSelect.dataset.activePresetName;
                applyQuickGroupTheme(false);
            }
            syncQuickSelectLabel();
        });

        try {
            const cachedActive = localStorage.getItem('tp_rpg_mixer_active_name_v1');
            if (cachedActive) {
                presetSelect.dataset.activePresetName = cachedActive;
                applyQuickGroupTheme(true);
            }
        } catch (_) {}

        syncQuickSelectLabel();
        const warmUpTexturesBridge = async () => {
            const texDoc = await ImageLoader.getTexturesDoc();
            if (!State.packs.length) State.packs = ImageLoader.discoverPacksFromPage(texDoc);
            const activeName = await ProfileSync.detectActiveProfilePresetName();
            if (!activeName) return;
            try { localStorage.setItem('tp_rpg_mixer_active_name_v1', activeName); } catch (_) {}
            presetSelect.dataset.activePresetName = activeName;
            applyQuickGroupTheme(true);
            const firstOpt = presetSelect.querySelector('option[value=""]');
            if (firstOpt && !presetSelect.disabled) firstOpt.textContent = `✓ ${activeName}`;
        };

        if (window.location.pathname.startsWith('/textures')) {
            warmUpTexturesBridge();
        } else if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(() => warmUpTexturesBridge(), { timeout: 1500 });
        } else {
            setTimeout(() => warmUpTexturesBridge(), 600);
        }

        presetSelect.addEventListener('pointerdown', syncQuickSelectLabel);
        presetSelect.addEventListener('focus', syncQuickSelectLabel);
        presetSelect.addEventListener('change', async () => {
            if (presetSelect.value === '__toggle_minimized__') {
                showMinimizedInQuickSelect = !showMinimizedInQuickSelect;
                presetSelect.value = '';
                syncQuickSelectLabel();
                requestAnimationFrame(() => {
                    try {
                        if (typeof presetSelect.showPicker === 'function') presetSelect.showPicker();
                        else presetSelect.focus();
                    } catch (_) { presetSelect.focus(); }
                });
                return;
            }
            const idx = Number(presetSelect.value);
            const list = Storage.getPresets();
            const chosen = Number.isInteger(idx) ? list[idx] : null;
            presetSelect.value = '';
            if (chosen) await quickApplyPresetHeadless(chosen, presetSelect);
        });

        const mixerBtnLabel = UIHelpers.el('span', { text: 'Texture Workshop' }, {
            display: 'inline-block',
            transition: 'transform 0.06s ease',
            pointerEvents: 'none'
        });
        const btn = UIHelpers.el('button', { id: 'tp-rpg-mixer-btn' }, {
            backgroundColor: '#2d5a27',
            backgroundImage: 'linear-gradient(155deg, #397032 0%, #244a1f 100%)',
            color: '#f0f0f0',
            borderTop: '1px solid #6cb862',
            borderLeft: '1px solid #5ba352',
            borderRight: '1px solid #1a3616',
            borderBottom: '1px solid #142911',
            borderRadius: '4px',
            padding: '7px 14px',
            fontFamily: 'sans-serif',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer',
            outline: 'none',
            textShadow: '0 1px 2px rgba(0, 0, 0, 0.85)',
            boxShadow: '1px 2px 8px rgba(0,0,0,0.5), inset 1px 1px 0 rgba(255, 255, 255, 0.14)',
            transition: 'box-shadow 0.08s ease, border-color 0.08s ease, background 0.08s ease',
            whiteSpace: 'nowrap'
        }, [mixerBtnLabel]);
        btn.addEventListener('pointerdown', () => {
            btn.style.backgroundColor = '#1e3d1a';
            btn.style.backgroundImage = 'linear-gradient(155deg, #1b3817 0%, #274f22 100%)';
            btn.style.borderTopColor = '#11210e';
            btn.style.borderLeftColor = '#11210e';
            btn.style.borderRightColor = '#6cb862';
            btn.style.borderBottomColor = '#6cb862';
            btn.style.boxShadow = 'inset 3px 3px 6px rgba(0, 0, 0, 0.92), inset 1.5px 1.5px 2px rgba(0, 0, 0, 0.8), inset -1px -1px 0 rgba(255, 255, 255, 0.18), 1px 1px 0 rgba(255, 255, 255, 0.14)';
            mixerBtnLabel.style.transform = 'translate(1.5px, 1.5px)';
        });
        const resetLauncherBtn = () => {
            btn.style.backgroundColor = '#2d5a27';
            btn.style.backgroundImage = 'linear-gradient(155deg, #397032 0%, #244a1f 100%)';
            btn.style.borderTopColor = '#6cb862';
            btn.style.borderLeftColor = '#5ba352';
            btn.style.borderRightColor = '#1a3616';
            btn.style.borderBottomColor = '#142911';
            btn.style.boxShadow = '1px 2px 8px rgba(0,0,0,0.5), inset 1px 1px 0 rgba(255, 255, 255, 0.14)';
            mixerBtnLabel.style.transform = '';
        };
        btn.addEventListener('pointerup', resetLauncherBtn);
        btn.addEventListener('pointerleave', resetLauncherBtn);
        btn.addEventListener('pointercancel', resetLauncherBtn);
        btn.addEventListener('click', () => openMixerModal());

        const launcherCluster = UIHelpers.el('div', { id: 'tp-rpg-launcher-cluster' }, {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px'
        }, [quickPresetGroup, btn]);

        const appRoot = document.querySelector('#root, main') || document.body;
        const heading = Array.from(appRoot.querySelectorAll('h1, h2, h3'))
        .find(h => h.textContent.trim().toLowerCase().includes('texture pack'));

        const logOutBtn = !heading && window.location.pathname.startsWith('/profile')
        ? Array.from(appRoot.querySelectorAll('a, button')).find(el => el.textContent.trim() === 'Log Out')
        : null;

        const releaseNotesLink = !heading && !logOutBtn
        ? Array.from(document.querySelectorAll('nav a, header a, ul li a'))
        .find(a => a.textContent.trim().toUpperCase() === 'RELEASE NOTES')
        : null;
        const topNavBar = releaseNotesLink
        ? (releaseNotesLink.closest('ul') || releaseNotesLink.parentElement)
        : null;

        if (heading && heading.parentElement) {
            const headerRow = UIHelpers.el('div', {}, {
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                width: '100%'
            });
            heading.parentElement.insertBefore(headerRow, heading);
            headerRow.append(heading, launcherCluster);
        } else if (logOutBtn && logOutBtn.parentElement) {
            logOutBtn.parentElement.style.display = 'inline-flex';
            logOutBtn.parentElement.style.alignItems = 'center';
            logOutBtn.parentElement.style.gap = '8px';
            logOutBtn.parentElement.insertBefore(launcherCluster, logOutBtn);
        } else if (topNavBar) {
            topNavBar.style.display = 'flex';
            topNavBar.style.alignItems = 'center';
            topNavBar.style.flexWrap = 'wrap';
            topNavBar.style.width = '100%';
            launcherCluster.style.marginLeft = 'auto';
            topNavBar.appendChild(launcherCluster);
        } else {
            Object.assign(launcherCluster.style, {
                position: 'fixed',
                bottom: '18px',
                right: '18px',
                zIndex: '9998',
                backgroundColor: 'rgba(18, 20, 26, 0.88)',
                padding: '5px',
                borderRadius: '6px',
                border: '1px solid #353945',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.8)'
            });
            document.body.appendChild(launcherCluster);
        }
    }

    function hasTargetHeading() {
        const path = window.location.pathname;
        const appRoot = document.querySelector('#root, main') || document.body;
        if (path.startsWith('/textures')) {
            return Array.from(appRoot.querySelectorAll('h1, h2, h3'))
                .some(h => h.textContent.trim().toLowerCase().includes('texture pack'));
        }
        if (path.startsWith('/profile')) {
            return Boolean(Array.from(appRoot.querySelectorAll('a, button')).find(el => el.textContent.trim() === 'Log Out'));
        }
        return Boolean(Array.from(document.querySelectorAll('nav a, header a, ul li a'))
                       .find(a => a.textContent.trim().toUpperCase() === 'RELEASE NOTES'));
    }

    function extractPendingShareFromUrl() {
        const hash = window.location.hash || '';
        const hashMatch = hash.match(/(?:^#|&)tpw=(TPB[23]:[A-Za-z0-9_-]+)/);
        if (hashMatch) {
            const nameMatch = hash.match(/(?:^#|&)name=([^&]+)/);
            let name = null;
            if (nameMatch) {
                try { name = decodeURIComponent(nameMatch[1].replace(/\+/g, ' ')).trim() || null; } catch (_) {}
            }
            return { code: hashMatch[1], name };
        }
        try {
            const params = new URLSearchParams(window.location.search);
            const param = params.get('tpw');
            if (param && (param.startsWith('TPB3:') || param.startsWith('TPB2:'))) {
                const name = (params.get('name') || '').trim() || null;
                return { code: param, name };
            }
        } catch (_) {}
        return null;
    }

    function tryBoot() {
        if (isLiveGameRoute()) return true;
        if (document.getElementById('tp-rpg-mixer-btn')) return true;
        if (hasTargetHeading()) {
            injectLauncherButton();
            const sharedPayload = extractPendingShareFromUrl();
            if (sharedPayload) {
                try {
                    const cleanSearch = window.location.search
                    .replace(/([?&])(?:tpw|name)=[^&]+&?/g, '$1')
                    .replace(/[?&]$/, '');
                    window.history.replaceState(null, '', window.location.pathname + cleanSearch);
                } catch (_) {}
                openMixerModal(sharedPayload);
            }
            return Boolean(document.getElementById('tp-rpg-mixer-btn'));
        }
        return false;
    }

    const bootObserver = new MutationObserver(() => {
        if (tryBoot()) bootObserver.disconnect();
    });

    window.addEventListener('hashchange', () => {
        const sharedPayload = extractPendingShareFromUrl();
        if (!sharedPayload) return;
        try {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        } catch (_) {}
        document.getElementById('tp-mixer-backdrop')?.remove();
        openMixerModal(sharedPayload);
    });

    if (!tryBoot()) {
        bootObserver.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => {
            if (!document.getElementById('tp-rpg-mixer-btn') && document.querySelector('canvas, img')) {
                injectLauncherButton();
                bootObserver.disconnect();
            }
        }, 2500);
    }
})();