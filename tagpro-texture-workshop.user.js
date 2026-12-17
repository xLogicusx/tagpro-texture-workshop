// ==UserScript==
// @name         TagPro Texture Workshop
// @namespace    https://github.com/xLogicusx/tagpro-texture-workshop
// @description  Interactive RPG-inventory-style custom texture pack builder
// @author       Logicus
// @version      1.4.5.1
// @license      MIT
// @match        https://tagpro.koalabeast.com/textures*
// @grant        none
// @downloadURL https://update.greasyfork.org/scripts/610441/TagPro%20Texture%20Workshop.user.js
// @updateURL https://update.greasyfork.org/scripts/610441/TagPro%20Texture%20Workshop.meta.js
// ==/UserScript==

(function() {
    'use strict';
    /* global CompressionStream, DecompressionStream */

    // =========================================================================
    // 1. CONFIG & CONSTANTS
    // =========================================================================
    const Config = {
        VERSION: '1.4.5.1',
        TILE_SIZE: 40,
        COLS: 16,
        ROWS: 11,
        MAX_HISTORY: 40,
        STORAGE_KEY: 'tp_rpg_mixer_state_v1',
        RESET_PREFS_KEY: 'tp_rpg_mixer_reset_prefs_v1',
        PRESETS_KEY: 'tp_rpg_mixer_presets_v1',
        PRESETS_SIZE_KEY: 'tp_rpg_mixer_presets_size_v1',
        URL_CACHE_KEY: 'tp_rpg_mixer_url_cache_v1',
        EXTRA_MANIFEST_KEY: 'tp_rpg_mixer_extra_manifest_v1',
        EXTRA_MANIFEST_TTL_MS: 7 * 24 * 60 * 60 * 1000,
        PREVIEW_OPEN_KEY: 'tp_rpg_mixer_preview_open_v1',
        PREVIEW_BG_KEY: 'tp_rpg_mixer_preview_bg_v1',
        BALL_RESET_SEEN_KEY: 'tp_rpg_mixer_ball_reset_seen_v1',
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
                label: 'Gravity Well Vortex (40×40)',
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

        function loadExternalCORS(url) {
            if (!url) return Promise.resolve(null);
            if (externalCache.has(url)) return externalCache.get(url);

            const p = new Promise(resolve => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => resolve(img);
                img.onerror = () => {
                    externalCache.delete(url);
                    resolve(null);
                };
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

        function discoverPacksFromPage() {
            const found = new Map();
            const appRoot = document.querySelector('#root, main') || document.body;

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

        return { loadExternalCORS, evictExternalCache, loadPackImage, loadExtraImage, resolveExtraAssignment, discoverPacksFromPage, checkFileDimensions, loadLocalImageFile };
    })();

    // =========================================================================
    // 5. SHARE CODEC
    // =========================================================================
    const ShareCodec = (() => {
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
                return new Uint8Array(await new Response(cs.readable).arrayBuffer());
            } catch (_) {
                return null;
            }
        }

        async function inflateBytes(bytes) {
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
            if (State.isCustomUrlAssignment(val)) return `${Config.CUSTOM_EXTRA_PREFIX}${val}`;
            return State.packs[val]?.slug ?? null;
        }

        function compactParams(p) {
            const out = {};
            if (p.hue) out.h = p.hue;
            if (p.sat !== 100) out.s = p.sat;
            if (p.bright !== 100) out.b = p.bright;
            if (p.contrast !== 100) out.c = p.contrast;
            if (p.tintEnabled) {
                out.te = 1;
                out.tc = p.tintColor;
                out.ts = p.tintStrength;
            }
            if (p.circleMask) {
                out.cm = 1;
                out.cr = p.circleRadius;
            }
            return out;
        }

        async function encode() {
            const base = State.basePack;
            const data = { b: base.slug };

            const unhostedFiles = [];
            if (base.slug === Config.CUSTOM_SLUG && base.url) {
                if (State.isLocalDataUrl(base.url)) {
                    unhostedFiles.push('tiles.png');
                } else {
                    data.u = base.url;
                }
                const be = {};
                for (const [file, val] of Object.entries(State.customBaselineExtras)) {
                    const serialized = serializeSourceRef(val);
                    if (serialized === '__local_unhosted__') unhostedFiles.push(file);
                    else be[file] = serialized;
                }
                if (Object.keys(be).length > 0) data.be = be;
            }

            const cellGroups = {};
            const recolorBuckets = new Map();

            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const key = `${x},${y}`;
                    const idx = State.cellAssignments[key];
                    const flat = y * Config.COLS + x;
                    if (idx !== State.basePackIndex && State.packs[idx]) {
                        const slug = State.packs[idx].slug;
                        (cellGroups[slug] ||= []).push(flat);
                    } else if (State.isCellCustom(idx)) {
                        const meta = State.recolorMeta[`cell:${key}`];
                        const srcRef = meta ? serializeSourceRef(meta.source) : '__local_unhosted__';
                        if (!meta || srcRef === '__local_unhosted__') {
                            unhostedFiles.push('tiles.png');
                        } else {
                            const p = compactParams(meta.params || {});
                            const bucketKey = `${srcRef}|${JSON.stringify(p)}`;
                            let bucket = recolorBuckets.get(bucketKey);
                            if (!bucket) {
                                bucket = { src: srcRef, p, cells: [] };
                                recolorBuckets.set(bucketKey, bucket);
                            }
                            bucket.cells.push(flat);
                        }
                    }
                }
            }
            if (Object.keys(cellGroups).length > 0) data.c = cellGroups;
            if (recolorBuckets.size > 0) data.rc = Array.from(recolorBuckets.values());

            const extraDiffs = {};
            const recolorExtras = {};
            for (const item of Config.ALL_EXTRA_ITEMS) {
                if (!State.isExtraModified(item.file)) continue;
                const val = State.extraAssignments[item.file];
                const meta = State.recolorMeta[`extra:${item.file}`];
                if (State.isLocalDataUrl(val) && meta) {
                    const srcRef = serializeSourceRef(meta.source);
                    if (srcRef === '__local_unhosted__') {
                        unhostedFiles.push(item.file);
                    } else if (meta.activeParams || meta.cooldownParams) {
                        recolorExtras[item.file] = {
                            src: srcRef,
                            ap: compactParams(meta.activeParams || {}),
                            cp: compactParams(meta.cooldownParams || {})
                        };
                    } else {
                        recolorExtras[item.file] = { src: srcRef, p: compactParams(meta.params || {}) };
                    }
                } else {
                    const serialized = serializeSourceRef(val);
                    if (serialized === '__local_unhosted__') unhostedFiles.push(item.file);
                    else extraDiffs[item.file] = serialized;
                }
            }
            if (Object.keys(extraDiffs).length > 0) data.e = extraDiffs;
            if (Object.keys(recolorExtras).length > 0) data.re = recolorExtras;
            if (unhostedFiles.length > 0) data.uh = Array.from(new Set(unhostedFiles));

            const rawBytes = new TextEncoder().encode(JSON.stringify(data));
            const compressed = await deflateBytes(rawBytes);

            if (compressed && compressed.length < rawBytes.length) {
                return `TPB2:${bytesToBase64Url(compressed)}`;
            }
            return `TPB1:${bytesToBase64Url(rawBytes)}`;
        }

        async function decode(rawCode) {
            const cleaned = (rawCode || '').trim();
            const isV2 = cleaned.startsWith('TPB2:');
            const isV1 = cleaned.startsWith('TPB1:');

            if (!isV1 && !isV2) {
                return { ok: false, error: 'Invalid code format (must start with TPB1: or TPB2:).' };
            }

            try {
                let bytes = base64UrlToBytes(cleaned.slice(5));
                if (isV2) {
                    bytes = await inflateBytes(bytes);
                    if (!bytes) return { ok: false, error: 'Your browser cannot decompress TPB2 share codes.' };
                }
                const data = JSON.parse(new TextDecoder().decode(bytes));
                if (!data || typeof data.b !== 'string') {
                    return { ok: false, error: 'Share code is missing base pack data.' };
                }
                return { ok: true, data };
            } catch (_) {
                return { ok: false, error: 'Could not decode share code (corrupted or truncated).' };
            }
        }

        return { encode, decode };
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
                    recolorDrafts: includeDrafts ? (State.recolorDrafts || {}) : {}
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
                if (customPack) {
                    payload.customPackUrl = customPack.url;
                    payload.customBaselineExtras = {};
                    for (const [file, val] of Object.entries(State.customBaselineExtras)) {
                        payload.customBaselineExtras[file] = serializeAssignment(val);
                    }
                }
                return JSON.stringify(payload);
            };

            try {
                localStorage.setItem(Config.STORAGE_KEY, buildPayload(true));
            } catch (_) {
                try {
                    State.recolorDrafts = {};
                    localStorage.setItem(Config.STORAGE_KEY, buildPayload(false));
                } catch (err) {
                    if (!quotaWarnedThisSession && onQuotaExceeded) {
                        quotaWarnedThisSession = true;
                        onQuotaExceeded(err);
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
            await assignBaseExtras(State.basePackIndex);

            try {
                const raw = localStorage.getItem(Config.STORAGE_KEY);
                if (!raw) return;
                const saved = JSON.parse(raw);
                State.recolorDrafts = (saved.recolorDrafts && typeof saved.recolorDrafts === 'object') ? saved.recolorDrafts : {};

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
        }


        function getPresets() {
            try {
                const raw = localStorage.getItem(Config.PRESETS_KEY);
                const parsed = raw ? JSON.parse(raw) : [];
                return Array.isArray(parsed) ? parsed : [];
            } catch (_) {
                return [];
            }
        }

        function setPresets(list) {
            try { localStorage.setItem(Config.PRESETS_KEY, JSON.stringify(list)); } catch (_) {}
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

        function saveCachedUrlForHash(hash, url) {
            if (!hash || !url || State.isLocalDataUrl(url)) return;
            try {
                const cache = getUrlCache();
                delete cache[hash];
                cache[hash] = url;
                const keys = Object.keys(cache);
                if (keys.length > 40) delete cache[keys[0]];
                localStorage.setItem(Config.URL_CACHE_KEY, JSON.stringify(cache));
            } catch (_) {}
        }

        async function upgradeMatchingPresetWithUrl(url) {
            if (!url || State.isLocalDataUrl(url)) return;
            const currentCode = await ShareCodec.encode();
            const presets = getPresets();
            let changed = false;

            for (const p of presets) {
                if (p.customTilesUrl) continue;
                if (p.code === currentCode) {
                    p.customTilesUrl = url;
                    delete p.noCustomUrl;
                    changed = true;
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
                if (p.noCustomUrl) continue;
                let url = p.customTilesUrl || null;
                if (!url && p.code) {
                    const decoded = await ShareCodec.decode(p.code);
                    if (decoded?.data?.u) {
                        url = decoded.data.u;
                        p.customTilesUrl = url;
                        presetsUpdated = true;
                    } else if (decoded?.ok) {
                        p.noCustomUrl = true;
                        presetsUpdated = true;
                    }
                }
                if (!url || State.isLocalDataUrl(url) || existingUrls.has(url)) continue;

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
                if (hash) {
                    saveCachedUrlForHash(hash, url);
                    existingUrls.add(url);
                }
            }

            if (presetsUpdated) setPresets(presets);
        }

        return { assignBaseExtras, saveState, setOnQuotaExceeded, loadSavedStateOrDefault, getPresets, setPresets, computeCanvasHash, getCachedUrlForHash, saveCachedUrlForHash, upgradeMatchingPresetWithUrl, seedUrlCacheFromPresets };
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

        function setOnCustomImgLoaded(cb) {
            onCustomImgLoaded = cb;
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

        function strokePerimeter(ctx, cells) {
            const set = new Set(cells.map(([x, y]) => `${x},${y}`));
            const T = Config.TILE_SIZE;
            ctx.beginPath();
            cells.forEach(([x, y]) => {
                const px = x * T, py = y * T;
                if (!set.has(`${x},${y - 1}`)) { ctx.moveTo(px, py + 1); ctx.lineTo(px + T, py + 1); }
                if (!set.has(`${x},${y + 1}`)) { ctx.moveTo(px, py + T - 1); ctx.lineTo(px + T, py + T - 1); }
                if (!set.has(`${x - 1},${y}`)) { ctx.moveTo(px + 1, py); ctx.lineTo(px + 1, py + T); }
                if (!set.has(`${x + 1},${y}`)) { ctx.moveTo(px + T - 1, py); ctx.lineTo(px + T - 1, py + T); }
            });
            ctx.stroke();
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

        function canvasToBlob(canvas) {
            return new Promise(resolve => {
                try {
                    canvas.toBlob(blob => resolve(blob), 'image/png');
                } catch (_) {
                    resolve(null);
                }
            });
        }

        function imageToBlob(img) {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            return canvasToBlob(c);
        }

        let bgMode = (() => {
            try { return localStorage.getItem(Config.PREVIEW_BG_KEY) || 'dark'; } catch (_) { return 'dark'; }
        })();

        function drawBackdrop(targetCtx, w, h) {
            if (bgMode === 'floor') {
                const T = Config.TILE_SIZE;
                for (let py = 0; py < h; py += T) {
                    for (let px = 0; px < w; px += T) {
                        targetCtx.drawImage(compositeCanvas, 13 * T, 4 * T, T, T, px, py, T, T);
                    }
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
                if (!srcImg) continue;

                const w = srcImg.naturalWidth;
                const h = srcImg.naturalHeight;
                const is5FrameSheet = w === 5 * T && h === T;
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
            rebuildComposite,
            bakeRecoloredAssets,
            applyColorFilterToCanvas,
            applyCircleMask,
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
            const typeKey = tex === MapPreview._particleSprites?.fire ? 'f' : 'p';
            const sprite = getTintedSprite(tex, typeKey, hexColor);
            const w = sprite.width * scale;
            const h = sprite.height * scale;
            ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
            ctx.translate(x, y);
            if (rotRad) ctx.rotate(rotRad);
            ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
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
                        visibleBoxes.push([2.2 * T, 1 * T, 60, 60], [9 * T + 6, 14 * T + 6, 60, 60]);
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

            // 4. Splats (above portals/boosts, alpha-checked)
            const splatImg = getExtraImg('splats.png');
            const splatBoxes = [
                { x: 2.2 * T, y: 1 * T, w: 60, h: 60, sy: 0 },
                { x: 9 * T + 6, y: 14 * T + 6, w: 60, h: 60, sy: 120 }
            ];
            for (const sb of splatBoxes) {
                if (splatImg && isSpritePixelOpaque(splatImg, 0, sb.sy, 120, 120, px - sb.x, py - sb.y, sb.w, sb.h)) {
                    const splatItem = Config.STATIC_EXTRAS.find(it => it.file === 'splats.png');
                    if (splatItem) {
                        return {
                            kind: 'extra',
                            file: 'splats.png',
                            isStatic: true,
                            title: splatItem.label,
                            items: [splatItem],
                            isSingle: false,
                            highlight: { gx, gy, px: sb.x, py: sb.y, w: sb.w, h: sb.h, isSingle: false }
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
                customPackData: customPack ? { name: customPack.name, url: customPack.url, img: customPack.img, extras: { ...customPack.extras } } : null
            };
        }

        function snapshotsEqual(a, b) {
            if (!a || !b || a.baseSlug !== b.baseSlug) return false;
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
            const style = document.createElement('style');
            style.id = 'tp-mixer-anim-styles';
            style.textContent = `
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
                .tp-btn {
                    background-color: #2a2a2a;
                    color: #ddd;
                    border: 1px solid #555;
                    border-radius: 4px;
                    padding: 5px 10px;
                    font-size: 12px;
                    cursor: pointer;
                    font-family: sans-serif;
                }
                .tp-btn:hover:not(:disabled) { background-color: #363636; border-color: #777; }
                .tp-btn:disabled { opacity: 0.42; cursor: not-allowed; }
                .tp-btn-primary { background-color: #3a7bd5; color: #fff; border: none; font-weight: 600; }
                .tp-btn-primary:hover:not(:disabled) { background-color: #4a8be5; }
                .tp-btn-danger { background-color: #b83232; color: #fff; border: 1px solid #d9534f; font-weight: 600; }
                .tp-btn-danger:hover:not(:disabled) { background-color: #c93b3b; }
                .tp-btn-green { background-color: #2e7d32; color: #fff; border: none; font-weight: 600; }
                .tp-btn-green:hover:not(:disabled) { background-color: #388e3c; }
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
                .tp-status-pill {
                    font-size: 10px;
                    line-height: 1.15;
                    padding: 3px 7px;
                    border-radius: 4px;
                    font-weight: 600;
                    white-space: pre-line;
                    text-align: center;
                    user-select: none;
                }
                .tp-status-ready {
                    background-color: #1c3320;
                    color: #8ce68c;
                    border: 1px solid #3c6e44;
                }
                .tp-status-upload {
                    background-color: #362b16;
                    color: #ffd166;
                    border: 1px solid #8a6d28;
                }
                @keyframes tpRecolorPulse {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(255, 215, 0, 0.45); border-color: #ffd700; }
                    50%      { box-shadow: 0 0 8px 2px rgba(255, 215, 0, 0.75); border-color: #fff099; }
                }
                .tp-recolor-armed {
                    animation: tpRecolorPulse 1.35s ease-in-out infinite;
                    color: #ffd700 !important;
                    background-color: #2b2616 !important;
                }
                @keyframes tpActiveEditPulse {
                    0%, 100% { border-color: #00e5ff; box-shadow: 0 0 0 0 rgba(0, 229, 255, 0.35); }
                    50%      { border-color: #80f2ff; box-shadow: 0 0 8px 1px rgba(0, 229, 255, 0.65); }
                }
                .tp-recolor-active-box {
                    animation: tpActiveEditPulse 1.8s ease-in-out infinite;
                }
                .tp-recolor-bar-intro {
                    animation: tpActiveEditPulse 0.65s ease-in-out 2;
                }
                @keyframes tpResetBallsAppear {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(255, 209, 102, 0); background-color: #2a2a2a; }
                    50%      { box-shadow: 0 0 8px 2px rgba(255, 209, 102, 0.7); background-color: #3d3319; }
                }
                .tp-reset-balls-blink {
                    animation: tpResetBallsAppear 0.55s ease-in-out 2;
                }

                .tp-resizable-dialog::-webkit-resizer {
                    background: linear-gradient(135deg, transparent 45%, #888 45%, #888 55%, transparent 55%, transparent 70%, #ffd700 70%, #ffd700 80%, transparent 80%);
                }
            `;
            document.head.appendChild(style);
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

        function createSubDialog({ title, titleColor = '#fff', borderColor = '#555', width = '460px', closeOnBackdrop = true, onClose = null, headerRight = null }) {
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
                backgroundColor: '#222',
                border: `2px solid ${borderColor}`,
                borderRadius: '8px',
                padding: '16px',
                width,
                maxWidth: '92vw',
                maxHeight: '85vh',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                color: '#eee'
            });

            const header = el('div', {}, {
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                borderBottom: '1px solid #3f3f3f',
                paddingBottom: '8px'
            });

            const titleEl = el('strong', { text: title }, { fontSize: '15px', color: titleColor });
            header.appendChild(titleEl);
            if (headerRight) header.appendChild(headerRight);

            function close(reason = 'dismiss') {
                if (!backdrop.isConnected) return;
                backdrop.remove();
                if (onClose) onClose(reason);
            }

            backdrop._tpClose = close;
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

        return { injectStyles, el, setSafeBgUrl, createSubDialog, triggerDownloadBlob, copyCanvasToClipboard };
    })();

    // =========================================================================
    // 11. DIALOGS & PICKERS
    // =========================================================================
    const Dialogs = (() => {
        const { el, setSafeBgUrl, createSubDialog, triggerDownloadBlob } = UIHelpers;

        function getResetCategoryStatus() {
            let walls = false, elements = false;
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    if (State.cellAssignments[`${x},${y}`] !== State.basePackIndex) {
                        if (x < 12) walls = true;
                        else elements = true;
                    }
                }
            }
            const portals_boosts = Config.ANIMATED_GROUPS.some(g => g.items.some(it => State.isExtraModified(it.file)));
            const splats_vortex = Config.STATIC_EXTRAS.some(it => State.isExtraModified(it.file));
            return { walls, elements, portals_boosts, splats_vortex };
        }

        function openResetDialog(onApplied) {
            const status = getResetCategoryStatus();
            const hasAnyMod = Object.values(status).some(Boolean);

            const selToggleLink = el('button', { text: 'Select All' }, {
                background: 'none', border: 'none', color: '#8ecae6', cursor: 'pointer', padding: '0', textDecoration: 'underline', fontSize: '12px'
            });
            const selModLink = el('button', { text: 'Modified Only', disabled: !hasAnyMod }, {
                background: 'none', border: 'none', color: hasAnyMod ? '#8ce68c' : '#666',
                cursor: hasAnyMod ? 'pointer' : 'not-allowed', opacity: hasAnyMod ? '1' : '0.5',
                padding: '0', textDecoration: hasAnyMod ? 'underline' : 'none', fontSize: '12px'
            });
            const quickActions = el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [selToggleLink, '•', selModLink]);

            const { dialog, close } = createSubDialog({
                title: `Reset to ${State.basePack.name}`,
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

            const listContainer = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '6px' });
            const checkboxes = categories.map(cat => {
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
                    backgroundColor: '#181818', border: '1px solid #333', borderRadius: '5px', padding: '8px 10px',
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

            confirmBtn.addEventListener('click', () => {
                const chosen = new Set(checkboxes.filter(x => x.cb.checked).map(x => x.cat.id));
                if (!chosen.size) return;

                const prefs = {};
                checkboxes.forEach(x => { prefs[x.cat.id] = x.cb.checked; });
                try { localStorage.setItem(Config.RESET_PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}

                const resetExtraItem = it => {
                    if (State.basePack?.slug === Config.CUSTOM_SLUG) {
                        State.extraAssignments[it.file] = it.file in State.customBaselineExtras ? State.customBaselineExtras[it.file] : null;
                    } else {
                        State.extraAssignments[it.file] = State.basePack?.extras?.[it.file] ? State.basePackIndex : null;
                    }
                };

                if (chosen.has('walls')) {
                    for (let y = 0; y < Config.ROWS; y++) {
                        for (let x = 0; x < 12; x++) State.cellAssignments[`${x},${y}`] = State.basePackIndex;
                    }
                }
                if (chosen.has('elements')) {
                    for (let y = 0; y < Config.ROWS; y++) {
                        for (let x = 12; x < Config.COLS; x++) State.cellAssignments[`${x},${y}`] = State.basePackIndex;
                    }
                }
                if (chosen.has('portals_boosts')) Config.ANIMATED_GROUPS.forEach(g => g.items.forEach(resetExtraItem));
                if (chosen.has('splats_vortex')) Config.STATIC_EXTRAS.forEach(resetExtraItem);

                close('confirm');
                onApplied();
            });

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
            const tilesNeedsHost = State.isTilesModified() || tilesIsLocal;
            const tilesHash = tilesNeedsHost ? await Storage.computeCanvasHash(CanvasEngine.compositeCanvas) : null;
            const cachedTilesUrl = tilesHash ? Storage.getCachedUrlForHash(tilesHash) : null;
            const defaultTilesUrl = (basePack.slug === Config.CUSTOM_SLUG && !tilesIsLocal)
            ? basePack.url
            : `/textures/${basePack.slug === Config.CUSTOM_SLUG ? 'classic' : basePack.slug}/tiles.png`;

            const list = [{
                filename: 'tiles.png',
                formLabel: 'Tiles',
                sourceName: State.isTilesModified() ? 'Custom Mix' : basePack.name,
                modified: State.isTilesModified(),
                needsUpload: tilesNeedsHost && !cachedTilesUrl,
                hasUrlBox: tilesNeedsHost,
                hash: tilesHash,
                resolvedUrl: cachedTilesUrl || (tilesNeedsHost ? '' : defaultTilesUrl),
                fallbackUrl: defaultTilesUrl,
                getBlob: () => CanvasEngine.canvasToBlob(CanvasEngine.compositeCanvas),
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
                alert(`Unable to export "${filename}" because the image host blocked direct editing. Try re-uploading the image directly to Imgur and pasting the direct https://i.imgur.com link.`);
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

        function openApplyExportDialog(entries, { applyCustomTilesAsset, onAppliedToProfile }) {
            const hasAnyModified = entries.some(e => e.modified);
            const selToggleLink = el('button', { text: 'Select All' }, {
                background: 'none', border: 'none', color: '#7ab8ff', cursor: 'pointer', padding: '0', textDecoration: 'underline', fontSize: '11px'
            });
            const selModLink = el('button', { text: 'Modified Only', disabled: !hasAnyModified }, {
                background: 'none', border: 'none', color: hasAnyModified ? '#8ce68c' : '#666',
                cursor: hasAnyModified ? 'pointer' : 'not-allowed', opacity: hasAnyModified ? '1' : '0.5',
                padding: '0', textDecoration: hasAnyModified ? 'underline' : 'none', fontSize: '11px'
            });

            const { dialog, close } = createSubDialog({
                title: 'Apply or Export Texture Pack',
                borderColor: '#3a7bd5',
                width: '490px',
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [selToggleLink, '•', selModLink])
            });

            const listContainer = el('div', {}, {
                display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto', paddingRight: '4px'
            });

            const rowControls = entries.map(entry => {
                const cb = el('input', {
                    type: 'checkbox',
                    checked: hasAnyModified ? entry.modified : (entry.filename === 'tiles.png')
                }, { accentColor: '#3a7bd5', cursor: 'pointer', margin: '0' });

                const copyBtn = el('button', {
                    className: 'tp-btn',
                    text: 'Copy',
                    title: `Copy ${entry.filename} to clipboard`
                }, { padding: '2px 7px', fontSize: '10px', flexShrink: '0' });

                copyBtn.addEventListener('click', async e => {
                    e.preventDefault();
                    e.stopPropagation();
                    const c = await entry.getCanvas();
                    const orig = copyBtn.textContent;
                    await UIHelpers.copyCanvasToClipboard(c, copyBtn, '✓ Copied');
                    setTimeout(() => { copyBtn.textContent = orig; copyBtn.style.color = ''; }, 1400);
                });

                const statusBadge = entry.hasUrlBox
                ? el('span', {
                    text: entry.needsUpload ? '⚠ Needs upload' : '✓ Hosted URL'
                }, {
                    fontSize: '10px', fontWeight: '600', padding: '1px 6px', borderRadius: '3px',
                    backgroundColor: entry.needsUpload ? '#362b16' : '#1c3320',
                    color: entry.needsUpload ? '#ffd166' : '#8ce68c',
                    border: `1px solid ${entry.needsUpload ? '#8a6d28' : '#3c6e44'}`
                    })
                : (entry.modified ? el('span', { className: 'tp-badge-mod', text: 'Modified' }) : null);

                const topLine = el('div', {}, {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', width: '100%'
                }, [
                    el('label', {}, { display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer', flex: '1', minWidth: '0' }, [
                        cb,
                        el('span', { text: entry.filename }, { fontSize: '12px', fontWeight: '600', color: '#eee' })
                    ]),
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: '0' }, [
                        statusBadge,
                        el('span', { text: entry.sourceName }, { fontSize: '11px', color: '#888' }),
                        copyBtn
                    ])
                ]);
                let urlInput = null;
                let urlHint = null;
                const children = [topLine];

                if (entry.hasUrlBox) {
                    urlInput = el('input', {
                        type: 'text',
                        className: 'tp-input',
                        value: entry.resolvedUrl || '',
                        placeholder: `Paste direct .png URL for ${entry.filename} (e.g. https://imgur.com...)`
                    }, {
                        width: '100%', padding: '5px 8px', fontSize: '11px',
                        borderColor: entry.resolvedUrl ? '#5cb85c' : '#8a6d28'
                    });

                    urlHint = el('div', {}, { fontSize: '10px', color: '#ffd166', display: 'none' });

                    const isInvalidHostedUrl = val => {
                        if (/^blob:/i.test(val)) {
                            return '⚠️ That is a temporary Imgur preview link (blob:). Wait 1–2 seconds for the upload to finish, then right-click → "Copy image address" again.';
                        }
                        if (/imgur\.com\/(a|gallery)\//i.test(val)) {
                            return '⚠️ Album/gallery link won\'t load in-game. Right-click the image → "Copy image address".';
                        }
                        return null;
                    };

                    const validateRowUrl = () => {
                        const val = urlInput.value.trim();
                        urlHint.style.display = 'none';
                        const err = val ? isInvalidHostedUrl(val) : null;
                        if (!val) {
                            urlInput.style.borderColor = '#8a6d28';
                            if (statusBadge) {
                                statusBadge.textContent = '⚠ Needs upload';
                                statusBadge.style.backgroundColor = '#362b16';
                                statusBadge.style.color = '#ffd166';
                                statusBadge.style.borderColor = '#8a6d28';
                            }
                        } else if (err) {
                            urlInput.style.borderColor = '#d9534f';
                            urlHint.style.display = 'block';
                            urlHint.style.color = '#ff8080';
                            urlHint.textContent = err;
                        } else {
                            urlInput.style.borderColor = '#5cb85c';
                            if (statusBadge) {
                                statusBadge.textContent = '✓ Hosted URL';
                                statusBadge.style.backgroundColor = '#1c3320';
                                statusBadge.style.color = '#8ce68c';
                                statusBadge.style.borderColor = '#3c6e44';
                            }
                        }
                    };

                    urlInput.addEventListener('input', validateRowUrl);
                    urlInput.addEventListener('paste', () => setTimeout(validateRowUrl, 0));
                    children.push(urlInput, urlHint);
                }

                const card = el('div', {}, {
                    display: 'flex', flexDirection: 'column', gap: '5px',
                    backgroundColor: entry.needsUpload ? '#221d14' : '#181818',
                    border: `1px solid ${entry.needsUpload ? '#7a5f24' : '#333'}`,
                    borderRadius: '5px', padding: '5px 9px'
                }, children);

                listContainer.appendChild(card);
                return { cb, entry, urlInput };
            });

            const zipCb = el('input', { type: 'checkbox', checked: true }, { accentColor: '#3a7bd5', margin: '0' });
            const zipRow = el('label', {}, {
                display: 'flex', alignItems: 'center', gap: '7px', fontSize: '11px', color: '#bbb',
                padding: '5px 2px', borderTop: '1px solid #333', userSelect: 'none'
            }, [zipCb, el('span', { text: 'Bundle downloaded files into a single .zip archive' })]);

            const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
            cancelBtn.addEventListener('click', () => close('cancel'));

            const downloadSelBtn = el('button', { className: 'tp-btn tp-btn-primary' });
            const applyProfileBtn = el('button', {
                className: 'tp-btn tp-btn-green',
                text: 'Apply to Profile →'
            }, { fontWeight: '700', border: '1px solid #66bb6a' });

            const syncDialogState = () => {
                const count = rowControls.filter(x => x.cb.checked).length;
                const multi = count > 1;
                selToggleLink.textContent = count === rowControls.length && rowControls.length > 0 ? 'Select None' : 'Select All';
                zipCb.disabled = !multi;
                zipRow.style.opacity = multi ? '1' : '0.45';
                zipRow.style.cursor = multi ? 'pointer' : 'not-allowed';
                downloadSelBtn.disabled = count === 0;
                if (count === 0) downloadSelBtn.textContent = 'Download';
                else if (multi && zipCb.checked) downloadSelBtn.textContent = `Download .zip (${count})`;
                else if (count === 1) downloadSelBtn.textContent = `Download ${rowControls.find(x => x.cb.checked).entry.filename}`;
                else downloadSelBtn.textContent = `Download ${count} PNGs`;
            };

            rowControls.forEach(({ cb }) => cb.addEventListener('change', syncDialogState));
            zipCb.addEventListener('change', syncDialogState);
            selToggleLink.addEventListener('click', () => {
                const next = !rowControls.every(x => x.cb.checked);
                rowControls.forEach(x => { x.cb.checked = next; });
                syncDialogState();
            });
            selModLink.addEventListener('click', () => {
                if (!hasAnyModified) return;
                rowControls.forEach(x => { x.cb.checked = x.entry.modified; });
                syncDialogState();
            });

            downloadSelBtn.addEventListener('click', async () => {
                const chosen = rowControls.filter(x => x.cb.checked).map(x => x.entry);
                if (!chosen.length) return;
                await executeDownload(chosen, zipCb.checked && chosen.length > 1, downloadSelBtn);
            });

            const applyErrorMsg = el('div', {}, {
                fontSize: '11px', color: '#ff8080', display: 'none', textAlign: 'right'
            });

            applyProfileBtn.addEventListener('click', async () => {
                const missing = rowControls.filter(x => x.entry.hasUrlBox && !x.urlInput.value.trim());
                if (missing.length > 0) {
                    missing.forEach(x => { x.urlInput.style.borderColor = '#d9534f'; });
                    missing[0].urlInput.focus();
                    applyErrorMsg.textContent = `Please paste a hosted image URL for ${missing.map(x => x.entry.filename).join(', ')} first.`;
                    applyErrorMsg.style.display = 'block';
                    return;
                }
                const invalid = rowControls.filter(x => x.entry.hasUrlBox && (/^blob:/i.test(x.urlInput.value.trim()) || /imgur\.com\/(a|gallery)\//i.test(x.urlInput.value.trim())));
                if (invalid.length > 0) {
                    invalid[0].urlInput.focus();
                    applyErrorMsg.textContent = `Please fix the invalid link for ${invalid.map(x => x.entry.filename).join(', ')} before applying.`;
                    applyErrorMsg.style.display = 'block';
                    return;
                }
                applyErrorMsg.style.display = 'none';
                applyProfileBtn.disabled = true;
                applyProfileBtn.textContent = 'Applying...';
                const fieldValues = {};

                for (const { entry, urlInput } of rowControls) {
                    const typed = urlInput ? urlInput.value.trim() : entry.resolvedUrl;
                    if (typed && entry.hash && !State.isLocalDataUrl(typed)) {
                        Storage.saveCachedUrlForHash(entry.hash, typed);
                        if (entry.filename === 'tiles.png') {
                            await Storage.upgradeMatchingPresetWithUrl(typed);
                            const loadedImg = await ImageLoader.loadExternalCORS(typed);
                            if (loadedImg) await applyCustomTilesAsset({ url: typed, img: loadedImg, label: 'Hosted' });
                        }
                    }
                    fieldValues[entry.formLabel] = typed || entry.fallbackUrl || '';
                }

                await ProfileSync.submitFieldValues(fieldValues);
                close('applied');
                if (onAppliedToProfile) onAppliedToProfile();
            });

            syncDialogState();
            dialog.append(
                listContainer,
                zipRow,
                applyErrorMsg,
                el('div', {}, { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px' }, [
                    cancelBtn,
                    downloadSelBtn,
                    applyProfileBtn
                ])
            );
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
                    'Paste a direct image link (such as ', el('code', { text: 'https://i.imgur.com/example.png' }),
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
                    placeholder: 'https://i.imgur.com/example.png'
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

        async function applyMixShareCode(rawCode, onApplied) {
            const decoded = await ShareCodec.decode(rawCode);
            if (!decoded.ok) return decoded;
            const { data } = decoded;

            const warnings = [];
            let targetBaseIdx = State.packs.findIndex(p => p.slug === data.b);

            if (data.b === Config.CUSTOM_SLUG) {
                if (data.u) {
                    const customImg = await ImageLoader.loadExternalCORS(data.u);
                    if (!customImg) {
                        return { ok: false, error: 'Could not load the custom base Tiles URL embedded in this code.' };
                    }
                    const customPack = {
                        name: 'Custom Tiles',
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
                circleRadius: p.cr !== undefined ? Number(p.cr) : 19
            });

            const cellItemsToBake = [];
            if (Array.isArray(data.rc)) {
                for (const group of data.rc) {
                    if (!group || !Array.isArray(group.cells) || !group.cells.length) continue;
                    let srcVal = null;
                    if (typeof group.src === 'string' && group.src.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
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

            if (Array.isArray(data.uh) && data.uh.length > 0) {
                warnings.push(`Note: Un-uploaded local file(s) (${data.uh.join(', ')}) were not embedded in this share code.`);
            }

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

        async function openPresetsDialog(onApplied, onNotice = null) {
            const closeX = el('button', { text: '✕' }, {
                background: 'transparent', color: '#aaa', border: 'none', fontSize: '15px', cursor: 'pointer'
            });
            let presetsResizeObserver = null;
            const { dialog, close } = createSubDialog({
                title: 'Mix Presets & Share Codes',
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '480px',
                onClose: () => presetsResizeObserver?.disconnect(),
                headerRight: closeX
            });
            dialog.classList.add('tp-resizable-dialog');

            let savedSize = null;
            try {
                const rawSize = localStorage.getItem(Config.PRESETS_SIZE_KEY);
                if (rawSize) savedSize = JSON.parse(rawSize);
            } catch (_) {}

            Object.assign(dialog.style, {
                padding: '12px 14px 10px 14px',
                gap: '10px',
                resize: 'both',
                overflow: 'hidden',
                minWidth: '420px',
                minHeight: '300px',
                ...(savedSize?.w ? { width: `${Math.min(Math.round(window.innerWidth * 0.92), Math.max(420, savedSize.w))}px` } : {}),
                ...(savedSize?.h ? { height: `${Math.min(Math.round(window.innerHeight * 0.85), Math.max(300, savedSize.h))}px` } : {})
            });

            if (typeof ResizeObserver !== 'undefined') {
                let initialized = false;
                presetsResizeObserver = new ResizeObserver(() => {
                    if (!initialized) { initialized = true; return; }
                    const w = Math.round(dialog.offsetWidth);
                    const h = Math.round(dialog.offsetHeight);
                    if (w >= 420 && h >= 300) {
                        try { localStorage.setItem(Config.PRESETS_SIZE_KEY, JSON.stringify({ w, h })); } catch (_) {}
                    }
                });
                presetsResizeObserver.observe(dialog);
            }
            closeX.addEventListener('click', () => close('close'));

            const currentCode = await ShareCodec.encode();
            const shareBox = el('input', { type: 'text', readOnly: true, value: currentCode, className: 'tp-input' }, {
                flex: '1', color: '#8ecae6', borderColor: '#444', fontSize: '11px', fontFamily: 'monospace'
            });
            shareBox.addEventListener('focus', () => shareBox.select());

            const copyBtn = el('button', { className: 'tp-btn tp-btn-primary', text: 'Copy' });
            copyBtn.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(currentCode);
                    copyBtn.textContent = 'Copied!';
                    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
                } catch (_) {
                    shareBox.select();
                    const ok = document.execCommand && document.execCommand('copy');
                    copyBtn.textContent = ok ? 'Copied!' : 'Press Ctrl+C';
                    setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1600);
                }
            });

            const shareSection = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '5px' }, [
                el('span', { text: 'Current Mix Share Code' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
                el('div', {}, { display: 'flex', gap: '6px' }, [shareBox, copyBtn])
            ]);

            const pasteBox = el('input', { type: 'text', placeholder: 'Paste TPB2:... or TPB1:... code here', className: 'tp-input' }, {
                flex: '1', fontSize: '11px', fontFamily: 'monospace'
            });
            const loadCodeBtn = el('button', { className: 'tp-btn tp-btn-green', text: 'Load' });
            const statusMsg = el('div', {}, { fontSize: '11px', color: '#f28b82', display: 'none' });

            loadCodeBtn.addEventListener('click', async () => {
                loadCodeBtn.disabled = true;
                loadCodeBtn.textContent = 'Loading...';
                const res = await applyMixShareCode(pasteBox.value, onApplied);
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

            const loadSection = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '5px' }, [
                el('span', { text: 'Load Share Code' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
                el('div', {}, { display: 'flex', gap: '6px' }, [pasteBox, loadCodeBtn]),
                statusMsg
            ]);

            const nameInput = el('input', { type: 'text', placeholder: 'Preset name (e.g. Dark Ranked Mix)', className: 'tp-input' }, { flex: '1' });
            const savePresetBtn = el('button', { className: 'tp-btn', text: 'Save Current' });
            const presetListBox = el('div', {}, {
                display: 'flex', flexDirection: 'column', gap: '0px', flex: '1', minHeight: '110px', overflowY: 'auto'
            });

            nameInput.addEventListener('keydown', e => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    savePresetBtn.click();
                }
            });

            let dragSrcIdx = null;
            let dropTargetIdx = null;

            const dropIndicator = el('div', {}, {
                height: '0px',
                borderTop: '2px solid #ffd700',
                boxShadow: '0 0 6px rgba(255, 215, 0, 0.9)',
                pointerEvents: 'none',
                position: 'relative',
                zIndex: '5'
            });

            const clearDropIndicator = () => {
                dropTargetIdx = null;
                dropIndicator.remove();
            };

            presetListBox.addEventListener('dragover', e => {
                if (dragSrcIdx === null) return;
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';

                const rows = Array.from(presetListBox.querySelectorAll('[data-preset-row="true"]'));
                if (!rows.length) return;

                let insertIdx = rows.length;
                for (let i = 0; i < rows.length; i++) {
                    const rect = rows[i].getBoundingClientRect();
                    if (e.clientY < rect.top + rect.height / 2) {
                        insertIdx = i;
                        break;
                    }
                }

                if (insertIdx === dragSrcIdx || insertIdx === dragSrcIdx + 1) {
                    clearDropIndicator();
                    return;
                }

                if (dropTargetIdx === insertIdx && dropIndicator.isConnected) return;
                dropTargetIdx = insertIdx;

                dropIndicator.style.top = insertIdx === 0 ? '0px' : '-2px';

                if (insertIdx < rows.length) {
                    presetListBox.insertBefore(dropIndicator, rows[insertIdx]);
                } else {
                    presetListBox.appendChild(dropIndicator);
                }
            });

            presetListBox.addEventListener('dragleave', e => {
                if (!presetListBox.contains(e.relatedTarget)) {
                    clearDropIndicator();
                }
            });

            presetListBox.addEventListener('drop', e => {
                e.preventDefault();
                const fromIdx = dragSrcIdx;
                const toIdx = dropTargetIdx;
                clearDropIndicator();
                dragSrcIdx = null;

                if (fromIdx === null || toIdx === null) return;
                const updated = Storage.getPresets();
                const [moved] = updated.splice(fromIdx, 1);
                if (moved) {
                    const adjustedIdx = toIdx > fromIdx ? toIdx - 1 : toIdx;
                    updated.splice(adjustedIdx, 0, moved);
                    Storage.setPresets(updated);
                }
                renderPresetList();
            });

            const renderPresetList = () => {
                const list = Storage.getPresets();
                presetListBox.innerHTML = '';
                if (!list.length) {
                    presetListBox.appendChild(el('div', { text: 'No saved presets yet.' }, { fontSize: '11px', color: '#777', fontStyle: 'italic' }));
                    return;
                }
                list.forEach((item, idx) => {
                    const dragHandle = el('span', { text: '⋮⋮', title: 'Drag to reorder' }, {
                        color: '#666', fontSize: '12px', cursor: 'grab', userSelect: 'none', paddingRight: '2px', lineHeight: '1'
                    });

                    const nameSpan = el('span', { text: item.name, title: 'Double-click to rename' }, {
                        fontSize: '12px', color: '#eee', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1', cursor: 'text'
                    });
                    nameSpan.addEventListener('dblclick', () => renameBtn.click());

                    const renameBtn = el('button', { text: '📝', title: 'Rename preset' }, {
                        background: 'transparent',
                        border: 'none',
                        borderRadius: '4px',
                        padding: '3px 4px',
                        fontSize: '11px',
                        lineHeight: '1',
                        cursor: 'pointer',
                        opacity: '0.72',
                        transition: 'opacity 0.12s ease, background-color 0.12s ease'
                    });
                    renameBtn.addEventListener('mouseenter', () => {
                        renameBtn.style.opacity = '1';
                        renameBtn.style.backgroundColor = '#2a2a2a';
                    });
                    renameBtn.addEventListener('mouseleave', () => {
                        renameBtn.style.opacity = '0.72';
                        renameBtn.style.backgroundColor = 'transparent';
                    });
                    renameBtn.addEventListener('click', () => {
                        const renameInput = el('input', {
                            type: 'text',
                            value: item.name
                        }, {
                            flex: '1', minWidth: '0', padding: '2px 4px 2px 6px', fontSize: '12px',
                            background: 'transparent', border: 'none', outline: 'none', color: '#fff'
                        });

                        const cancelEditBtn = el('button', {
                            type: 'button',
                            text: '✕',
                            title: 'Cancel renaming'
                        }, {
                            background: 'transparent', border: 'none', color: '#999',
                            padding: '0 6px', fontSize: '11px', lineHeight: '1', cursor: 'pointer', flexShrink: '0'
                        });
                        cancelEditBtn.addEventListener('mouseenter', () => { cancelEditBtn.style.color = '#ffd166'; });
                        cancelEditBtn.addEventListener('mouseleave', () => { cancelEditBtn.style.color = '#999'; });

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
                                const conflictIdx = updated.findIndex(
                                    (p, pIdx) => pIdx !== idx && p.name.toLowerCase() === nextName.toLowerCase()
                                );

                                if (conflictIdx >= 0) {
                                    const existingNames = new Set(updated.map(p => p.name.toLowerCase()));
                                    const choice = await openDuplicatePresetDialog(updated[conflictIdx].name, existingNames);
                                    if (choice.action === 'cancel') {
                                        renderPresetList();
                                        return;
                                    }
                                    if (updated[idx]) {
                                        updated[idx].name = choice.name;
                                        if (choice.action === 'overwrite') {
                                            updated.splice(conflictIdx, 1);
                                        }
                                        Storage.setPresets(updated);
                                    }
                                } else if (updated[idx]) {
                                    updated[idx].name = nextName;
                                    Storage.setPresets(updated);
                                }
                            }
                            renderPresetList();
                        };

                        cancelEditBtn.addEventListener('mousedown', e => {
                            e.preventDefault();
                            commitRename(false);
                        });

                        renameInput.addEventListener('keydown', e => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                commitRename(true);
                            } else if (e.key === 'Escape') {
                                e.preventDefault();
                                e.stopPropagation();
                                commitRename(false);
                            }
                        });
                        renameInput.addEventListener('blur', () => commitRename(true));

                        row.draggable = false;
                        renameBtn.style.display = 'none';
                        nameSpan.replaceWith(editBox);
                        renameInput.focus();
                        renameInput.select();
                    });

                    const useBtn = el('button', { className: 'tp-btn tp-btn-green', text: 'Load' }, { padding: '3px 8px', fontSize: '11px' });
                    useBtn.addEventListener('click', async () => {
                        const res = await applyMixShareCode(item.code, onApplied);
                        if (res.ok && item.customTilesUrl && !State.isLocalDataUrl(item.customTilesUrl)) {
                            const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                            Storage.saveCachedUrlForHash(hash, item.customTilesUrl);
                        }
                        if (!res.ok) {
                            statusMsg.style.color = '#ff8080';
                            statusMsg.style.display = 'block';
                            statusMsg.textContent = res.error;
                        } else {
                            close('loaded');
                            if (res.warnings.length > 0 && onNotice) onNotice(res.warnings.join(' '));
                        }
                    });

                    const overwriteBtn = el('button', {
                        className: 'tp-btn',
                        text: '💾',
                        title: 'Overwrite this preset (or save as a numbered copy) with your current mix'
                    }, {
                        padding: '3px 6px',
                        fontSize: '11px',
                        lineHeight: '1',
                        backgroundColor: '#3a1a1a',
                        borderColor: '#8a3232'
                    });
                    overwriteBtn.addEventListener('click', () => savePresetByName(item.name));

                    const cpBtn = el('button', { className: 'tp-btn', text: 'Copy' }, { padding: '3px 7px', fontSize: '11px' });
                    cpBtn.addEventListener('click', async () => {
                        try {
                            await navigator.clipboard.writeText(item.code);
                            cpBtn.textContent = '✓';
                            setTimeout(() => { cpBtn.textContent = 'Copy'; }, 1200);
                        } catch (_) {
                            statusMsg.style.color = '#ff8080';
                            statusMsg.style.display = 'block';
                            statusMsg.textContent = 'Could not copy to clipboard.';
                        }
                    });

                    const delBtn = el('button', { text: 'X', title: 'Delete preset' }, {
                        background: 'transparent', color: '#888', border: 'none', fontSize: '12px', cursor: 'pointer', padding: '2px 5px'
                    });
                    delBtn.addEventListener('mouseenter', () => { delBtn.style.color = '#ff8080'; });
                    delBtn.addEventListener('mouseleave', () => { delBtn.style.color = '#888'; });
                    delBtn.addEventListener('click', () => {
                        const { dialog: confirmDlg, close: closeConfirm } = createSubDialog({
                            title: 'Delete Preset',
                            titleColor: '#ff8080',
                            borderColor: '#b83232',
                            width: '360px'
                        });
                        const confirmMsg = el('div', {}, { fontSize: '12px', color: '#ccc', lineHeight: '1.45' }, [
                            'Are you sure you want to delete ', el('b', { text: `"${item.name}"` }, { color: '#fff' }),
                            '? This cannot be undone.'
                        ]);
                        const cancelDelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
                        cancelDelBtn.addEventListener('click', () => closeConfirm('cancel'));

                        const doDelBtn = el('button', { className: 'tp-btn tp-btn-danger', text: 'Delete' });
                        doDelBtn.addEventListener('click', () => {
                            const updated = Storage.getPresets();
                            updated.splice(idx, 1);
                            Storage.setPresets(updated);
                            closeConfirm('delete');
                            renderPresetList();
                        });

                        confirmDlg.append(
                            confirmMsg,
                            el('div', {}, { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }, [cancelDelBtn, doDelBtn])
                        );
                    });

                    const row = el('div', { draggable: true, 'data-preset-row': 'true' }, {
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                        backgroundColor: '#191919', border: '1px solid #333',
                        borderTop: idx === 0 ? '1px solid #333' : 'none',
                        borderRadius: idx === 0 && list.length === 1 ? '4px' : (idx === 0 ? '4px 4px 0 0' : (idx === list.length - 1 ? '0 0 4px 4px' : '0')),
                        padding: '5px 8px'
                    }, [
                        dragHandle,
                        renameBtn,
                        nameSpan,
                        el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: '0' }, [overwriteBtn, cpBtn, useBtn, delBtn])
                    ]);

                    row.addEventListener('dragstart', e => {
                        dragSrcIdx = idx;
                        row.style.opacity = '0.45';
                        if (e.dataTransfer) {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(idx));
                        }
                    });
                    row.addEventListener('dragend', () => {
                        clearDropIndicator();
                        dragSrcIdx = null;
                        row.style.opacity = '1';
                    });

                    presetListBox.appendChild(row);
                });
            };

            async function savePresetByName(rawName, clearInput = false) {
                const list = Storage.getPresets();
                const existingIdx = list.findIndex(p => p.name.toLowerCase() === rawName.toLowerCase());
                const code = await ShareCodec.encode();

                let customTilesUrl = null;
                if (State.basePack?.slug === Config.CUSTOM_SLUG && State.basePack.url && !State.isLocalDataUrl(State.basePack.url) && !State.isTilesModified()) {
                    customTilesUrl = State.basePack.url;
                } else if (State.isTilesModified() || (State.basePack?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(State.basePack.url))) {
                    const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                    customTilesUrl = Storage.getCachedUrlForHash(hash);
                }

                const entry = customTilesUrl ? { name: rawName, code, customTilesUrl } : { name: rawName, code };

                if (existingIdx >= 0) {
                    const existingNames = new Set(list.map(p => p.name.toLowerCase()));
                    const choice = await openDuplicatePresetDialog(list[existingIdx].name, existingNames);
                    if (choice.action === 'cancel') return;
                    entry.name = choice.name;
                    if (choice.action === 'overwrite') {
                        list[existingIdx] = entry;
                    } else {
                        list.unshift(entry);
                    }
                } else {
                    list.unshift(entry);
                }

                Storage.setPresets(list);
                if (clearInput) nameInput.value = '';
                renderPresetList();
            }

            savePresetBtn.addEventListener('click', () => {
                const rawName = nameInput.value.trim() || `${State.basePack.name} Mix`;
                savePresetByName(rawName, true);
            });

            renderPresetList();
            dialog.append(
                shareSection,
                loadSection,
                el('div', {}, { display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid #3a3a3a', paddingTop: '10px', flex: '1', minHeight: '0' }, [
                    el('span', { text: 'Saved Presets' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
                    el('div', {}, { display: 'flex', gap: '6px' }, [nameInput, savePresetBtn]),
                    presetListBox
                ])
            );
        }

        function openCellsPickerSubwindow(selectionId, selectionTitle, targetCells, onSelectCallback, onRecolor = null) {
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '160px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });
            const recolorBtn = onRecolor ? el('button', {
                className: 'tp-btn',
                text: '🎨 Recolor',
                title: 'Adjust color & tint live in workshop'
            }, {
                borderColor: '#d4af37',
                color: '#ffd700',
                fontWeight: '600'
            }) : null;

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
            const recolorBtn = onRecolor ? el('button', {
                className: 'tp-btn',
                text: '🎨 Recolor',
                title: 'Adjust color & tint live in workshop'
            }, {
                borderColor: '#d4af37',
                color: '#ffd700',
                fontWeight: '600'
            }) : null;

            const isSingleScope = (scope === 'active' || scope === 'cooldown') && targetItems.length === 1 && !isStaticExtra;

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
                const w = 5 * T;
                const h = T;
                const curRes = await ImageLoader.resolveExtraAssignment(file);
                const baseImg = curRes.img || await ImageLoader.loadExternalCORS(`/images/${file}`);

                const out = document.createElement('canvas');
                out.width = w;
                out.height = h;
                const outCtx = out.getContext('2d');
                if (baseImg) outCtx.drawImage(baseImg, 0, 0, w, h);

                if (scope === 'active') {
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

            observer = new IntersectionObserver(entries => {
                entries.forEach(ioEntry => {
                    if (!ioEntry.isIntersecting) return;
                    const card = ioEntry.target;
                    observer.unobserve(card);

                    const idx = Number(card.dataset.packIdx);
                    const pack = State.packs[idx];
                    const row = card.querySelector('.tp-extra-row');
                    const entryRef = cardEntries[Number(card.dataset.entryIdx)];

                    Promise.all(targetItems.map(it => ImageLoader.loadExtraImage(pack, it.file))).then(imgs => {
                        if (!imgs[0]) {
                            card.remove();
                            updateFilter();
                            return;
                        }
                        entryRef.available = true;
                        if (isStaticExtra) {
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

                        card.addEventListener('click', async () => {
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
            }, { root: grid, rootMargin: '120px' });

            State.packs.forEach((pack, idx) => {
                if (pack.slug === Config.CUSTOM_SLUG) return;
                const isSelected = !isSingleScope && targetItems.every(it => State.extraAssignments[it.file] === idx);
                const row = el('div', { className: 'tp-extra-row' }, {
                    display: 'flex', gap: '6px', justifyContent: 'center', alignItems: 'center', minHeight: '48px'
                });
                const nameEl = el('div', { text: pack.name }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isSelected ? '#8ce68c' : '#ddd'
                });
                const entryIdx = cardEntries.length;
                const itemCard = el('div', {
                    className: `tp-picker-card${isSelected ? ' is-selected' : ''}`,
                    'data-pack-idx': String(idx),
                    'data-entry-idx': String(entryIdx)
                }, {}, [row, nameEl]);

                grid.appendChild(itemCard);
                observer.observe(itemCard);
                cardEntries.push({ el: itemCard, nameLower: pack.name.toLowerCase(), available: false });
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

        return {
            getResetCategoryStatus,
            openResetDialog,
            gatherExportableEntries,
            executeDownload,
            openApplyExportDialog,
            openPresetsDialog,
            openCellsPickerSubwindow,
            openExtraPickerSubwindow,
            openCustomAssetImportDialog,
            openBasePackPickerSubwindow
        };

        function openBasePackPickerSubwindow(onSelectPack) {
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '170px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });

            let observer;
            const { dialog, close } = createSubDialog({
                title: 'Select Base Texture Pack',
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '820px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }, [searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));

            const grid = el('div', {}, {
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
                gap: '10px',
                overflowY: 'auto',
                padding: '4px'
            });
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
                const wallSpots = [, [1, 0, 2, 0],
                      , [1, 1, 0, 7],
                      [0, 2, 5, 10]
                ];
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
                const isSelected = idx === State.basePackIndex;
                const holder = el('div', { className: 'tp-preview-holder' }, {
                    minHeight: '102px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                });
                const nameEl = el('div', { text: pack.name }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isSelected ? '#8ce68c' : '#ddd'
                });
                const card = el('div', {
                    className: `tp-picker-card${isSelected ? ' is-selected' : ''}`,
                    'data-pack-idx': String(idx)
                }, {}, [holder, nameEl]);

                card.addEventListener('click', async () => {
                    close('select');
                    await onSelectPack(idx);
                });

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
            const appRoot = document.querySelector('#root, main') || document.body;
            const importTab = Array.from(appRoot.querySelectorAll('a, button, div, span, li'))
            .filter(node => !node.closest('#tp-mixer-backdrop, #tp-rpg-mixer-btn') && node.textContent.trim() === 'Import Custom')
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
                    alert('Could not load the tiles URL from your profile "Import Custom" tab. Make sure it is a direct image link, such as https://i.imgur.com/example.png');
                    return;
                }
                targetBaseIdx = upsertCustomTilesPack({ name: 'Custom Tiles', url: tilesUrl, img: customImg });
            }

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

        async function submitFieldValues(fieldValues) {
            const { appRoot, labelToInput } = await openAndMapCustomInputs();
            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;

            for (const [label, val] of Object.entries(fieldValues)) {
                const inp = labelToInput[label];
                if (!inp) continue;
                nativeSetter.call(inp, val);
                inp.dispatchEvent(new Event('input', { bubbles: true }));
                inp.dispatchEvent(new Event('change', { bubbles: true }));
            }

            await new Promise(r => setTimeout(r, 80));

            const submitBtn = Array.from(appRoot.querySelectorAll('button, input[type="submit"], a'))
            .find(el => !el.closest('#tp-mixer-backdrop') && el.textContent.trim().toUpperCase() === 'IMPORT TEXTURES');
            if (submitBtn && !submitBtn.disabled) {
                submitBtn.click();
            }
        }

        return { importFromProfile, submitFieldValues };
    })();

    // =========================================================================
    // 13. MAIN MIXER MODAL & BOOTSTRAP
    // =========================================================================
    async function openMixerModal() {
        if (document.getElementById('tp-mixer-backdrop')) return;
        UIHelpers.injectStyles();

        State.packs = ImageLoader.discoverPacksFromPage();
        if (!State.packs.length) {
            alert('No texture packs detected yet—wait a moment for the page to finish loading.');
            return;
        }

        await Storage.loadSavedStateOrDefault();
        await ImageLoader.loadPackImage(State.basePack);

        const { el, setSafeBgUrl } = UIHelpers;
        const backdrop = el('div', { id: 'tp-mixer-backdrop' }, {
            position: 'fixed', inset: '0', backgroundColor: 'rgba(0, 0, 0, 0.82)', zIndex: '10000',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'sans-serif', color: '#e5e5e5'
        });

        const modal = el('div', {}, {
            backgroundColor: '#1e1e1e', border: '2px solid #444', borderRadius: '8px', padding: '10px 12px 8px 12px',
            width: 'fit-content', maxWidth: '96vw', maxHeight: '95vh', overflowY: 'auto',
            boxShadow: '0 10px 30px rgba(0,0,0,0.75)', display: 'flex', flexDirection: 'column', gap: '10px'
        });

        const version = (typeof GM_info !== 'undefined' && GM_info.script?.version) ? GM_info.script.version : Config.VERSION;
        const title = el('div', {}, { display: 'flex', flexDirection: 'column', lineHeight: '1.15', flexShrink: '0' }, [
            el('div', {}, { display: 'flex', alignItems: 'baseline', gap: '5px' }, [
                el('strong', { text: 'Texture Workshop' }, { fontSize: '15px', color: '#fff', whiteSpace: 'nowrap' }),
                el('span', { text: `v${version}` }, { fontSize: '11px', color: '#777' })
            ]),
            el('div', { text: 'by Logicus' }, { fontSize: '11px', color: '#3c6e6b', textAlign: 'right' })
        ]);

        const baseBtnText = el('span', {}, { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
        const baseBtn = el('button', { type: 'button' }, {
            backgroundColor: '#2a2a2a', color: '#fff', border: '1px solid #555', borderRadius: '4px 0 0 4px',
            padding: '5px 8px', fontSize: '12px', width: '148px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', textAlign: 'left'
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
                    HistoryManager.push();
                }
                Storage.saveState();
                syncUndoRedoButtons();
                syncResetButtonState();
                syncBaseDropdownOptions();
                refreshBottomBars();
                CanvasEngine.rebuildComposite();
                redrawMainCanvas();
                if (previewCb.checked) {
                    await MapPreview.refreshExtras();
                    MapPreview.render();
                } else {
                    MapPreview.invalidate();
                }
                await syncUploadStatusPill();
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
            if (nextIdx === State.basePackIndex) return;
            State.basePackIndex = nextIdx;
            try { localStorage.removeItem(Config.RESET_PREFS_KEY); } catch (_) {}
            await ImageLoader.loadPackImage(State.basePack);
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) State.cellAssignments[`${x},${y}`] = State.basePackIndex;
            }
            await Storage.assignBaseExtras(State.basePackIndex);
            syncAllUI(true);
        }

        async function applyCustomTilesAsset({ url, img, label }) {
            if (RecolorBar.isToolMode) RecolorBar.close();
            const packName = label ? `Custom (${label})` : 'Custom Tiles';
            const customIdx = upsertCustomTilesPack({ name: packName, url, img });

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
        }

        function syncBaseDropdownOptions() {
            baseBtnText.textContent = State.basePack?.name || '';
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
                const isCurrent = idx === State.basePackIndex;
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

        baseBtn.addEventListener('click', e => { e.stopPropagation(); setBaseMenuOpen(!isBaseMenuOpen); });
        const onDocClickCloseBase = e => { if (isBaseMenuOpen && !baseDropdownWrap.contains(e.target)) setBaseMenuOpen(false); };
        const onWinBlurCloseBase = () => {
            if (isBaseMenuOpen) setBaseMenuOpen(false);
            if (State.previewHoveredTarget) {
                State.previewHoveredTarget = null;
                MapPreview.setHoveredTile(null);
                redrawMainCanvas();
                refreshAnimHighlights();
            }
            if (State.isAltHeld || State.isShiftHeld) {
                State.isAltHeld = false;
                State.isShiftHeld = false;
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
            padding: '5px 8px',
            fontSize: '12px',
            lineHeight: '1',
            color: '#ffd700',
            borderColor: '#555',
            borderRadius: '0 4px 4px 0',
            marginLeft: '-1px'
        });
        browseBaseBtn.addEventListener('click', e => {
            e.stopPropagation();
            setBaseMenuOpen(false);
            Dialogs.openBasePackPickerSubwindow(selectBasePack);
        });

        const baseWrapper = el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px' }, [
            el('span', { text: 'Base:' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
            el('div', {}, { display: 'inline-flex', alignItems: 'stretch' }, [baseDropdownWrap, browseBaseBtn])
        ]);
        syncBaseDropdownOptions();

        const resetBtn = el('button', {
            className: 'tp-btn tp-btn-danger',
            text: 'Reset to Base...',
            title: 'Choose which categories to revert back to the current Base pack'
        });
        const undoBtn = el('button', { className: 'tp-btn', text: '↶', title: 'Undo (Ctrl+Z)' }, { padding: '5px 9px', fontSize: '13px', fontWeight: '700', lineHeight: '1' });
        const redoBtn = el('button', { className: 'tp-btn', text: '↷', title: 'Redo (Ctrl+Y / Ctrl+Shift+Z)' }, { padding: '5px 9px', fontSize: '13px', fontWeight: '700', lineHeight: '1' });
        const presetsBtn = el('button', { className: 'tp-btn', text: 'Presets...', title: 'Save, load, or share mix codes' });
        const applyExportBtn = el('button', {
            className: 'tp-btn tp-btn-green',
            text: 'Apply / Export...',
            title: 'Apply pack to TagPro Profile or download files • Shift + Click to instantly download .zip'
        }, {
            padding: '5px 11px',
            fontWeight: '700',
            border: '1px solid #66bb6a',
            boxShadow: '0 0 10px rgba(46, 125, 50, 0.45)',
            whiteSpace: 'nowrap'
        });

        const uploadStatusPill = el('span', { className: 'tp-status-pill tp-status-ready' });
        let matchedTilesUrl = null;
        let hashCheckSeq = 0;

        CanvasEngine.setOnCustomImgLoaded(() => {
            redrawMainCanvas();
            syncUploadStatusPill();
        });

        async function syncUploadStatusPill() {
            const seq = ++hashCheckSeq;
            const tilesIsLocal = State.basePack?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(State.basePack.url);
            const tilesNeedCheck = State.isTilesModified() || tilesIsLocal;
            const localExtras = State.getModifiedLocalExtras();

            matchedTilesUrl = null;
            const unhostedFiles = [];

            if (tilesNeedCheck) {
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                if (seq !== hashCheckSeq) return;
                matchedTilesUrl = Storage.getCachedUrlForHash(hash);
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
                uploadStatusPill.className = 'tp-status-pill tp-status-upload';
                uploadStatusPill.textContent = unhostedFiles.length === 1
                    ? `⚠ ${unhostedFiles[0]}\nneeds upload`
                    : `⚠ ${unhostedFiles.length} files\nneed upload`;
                uploadStatusPill.title = `Needs hosted URL in Apply / Export...: ${unhostedFiles.join(', ')}`;
                applyExportBtn.textContent = 'Apply / Export...';
                applyExportBtn.title = 'Open Apply & Export screen to host modified files • Shift + Click to open dialog anytime';
                return;
            }

            uploadStatusPill.className = 'tp-status-pill tp-status-ready';
            uploadStatusPill.textContent = '✓ No upload\nneeded';
            uploadStatusPill.title = matchedTilesUrl
                ? `Hosted URL linked (${matchedTilesUrl}) — Click to apply in 1 click.`
                : 'All active files already have direct URLs — Click to apply in 1 click.';
            applyExportBtn.textContent = 'Apply →';
            applyExportBtn.title = 'Apply directly to TagPro Profile in 1 click • Shift + Click to Export / Download files';
        }

        const closeBtn = el('button', { className: 'tp-btn', text: '✕' }, { padding: '4px 9px', fontWeight: 'bold' });

        function syncResetButtonState() {
            const resetStatus = Dialogs.getResetCategoryStatus();
            const hasChanges = Object.values(resetStatus).some(Boolean);
            const baseName = State.basePack?.name || 'Base pack';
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
            if (State.isAnythingModified()) Dialogs.openResetDialog(() => syncAllUI(true));
        });
        undoBtn.addEventListener('click', () => HistoryManager.undo(() => syncAllUI(false)));
        redoBtn.addEventListener('click', () => HistoryManager.redo(() => syncAllUI(false)));
        presetsBtn.addEventListener('click', () => {
            if (RecolorBar.isToolMode) RecolorBar.close();
            Dialogs.openPresetsDialog(() => syncAllUI(true), showWorkshopNotice);
        });
        applyExportBtn.addEventListener('click', async e => {
            if (RecolorBar.isEditing) await RecolorBar.commit();
            const entries = await Dialogs.gatherExportableEntries();
            const unhosted = entries.filter(en => en.needsUpload);

            if (e.shiftKey || unhosted.length > 0) {
                Dialogs.openApplyExportDialog(entries, {
                    applyCustomTilesAsset,
                    onAppliedToProfile: cleanupModal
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
            cleanupModal();
        });

        const mainCanvas = el('canvas', { width: Config.COLS * Config.TILE_SIZE, height: Config.ROWS * Config.TILE_SIZE }, {
            display: 'block', width: '100%', height: 'auto', imageRendering: 'pixelated'
        });
        const mainCtx = mainCanvas.getContext('2d');
        const canvasWrap = el('div', {}, {
            position: 'relative', alignSelf: 'center', border: '2px solid #555', backgroundColor: '#121212', cursor: 'pointer', maxWidth: '100%'
        }, [mainCanvas]);
        attachFileDropZone(canvasWrap, ['tiles.png'], async res => {
            await applyCustomTilesAsset({ url: res.dataUrl, img: res.img, label: res.fileName.replace(/\.png$/i, '') });
        });

        const tooltip = el('div', {}, {
            all: 'initial', position: 'fixed', left: '-9999px', top: '-9999px', pointerEvents: 'none',
            display: 'none', flexDirection: 'column', alignItems: 'center', gap: '6px', width: 'max-content',
            fontFamily: 'sans-serif', color: '#e5e5e5', backgroundColor: '#16181d', border: '2px solid #d4af37',
            borderRadius: '6px', padding: '10px', boxShadow: '0 6px 20px rgba(0,0,0,0.85)', zIndex: '10002'
        });
        document.body.appendChild(tooltip);
        const prevBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        function positionTooltip(e) {
            const pad = 16;
            tooltip.style.left = '0px';
            tooltip.style.top = '0px';
            const { width: w, height: h } = tooltip.getBoundingClientRect();
            let left = e.clientX + pad;
            let top = e.clientY + pad;
            if (left + w > window.innerWidth - 10) left = e.clientX - w - pad;
            if (top + h > window.innerHeight - 10) top = e.clientY - h - pad;
            tooltip.style.left = `${Math.max(8, left)}px`;
            tooltip.style.top = `${Math.max(8, top)}px`;
            tooltip.style.visibility = 'visible';
        }

        function getActiveSelection() {
            if (!State.hoveredCell) return null;
            const col = State.hoveredCell.at(0);
            const row = State.hoveredCell.at(1);
            const group = cellToGroup.get(`${col},${row}`);
            if (!group) return null;

            if (State.isShiftHeld) {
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
                const targetFiles = State.isShiftHeld ? [item.file] : group.items.map(it => it.file);
                MapPreview.setExternalHighlight({
                    cellKeys: null,
                    files: new Set(targetFiles),
                    isSingle: State.isShiftHeld,
                    scope: State.isShiftHeld ? scope : null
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
            padding: '6px 10px', fontSize: '11px', color: '#ffd166', lineHeight: '1.35',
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
                ctx.fillStyle = active.isSingle ? 'rgba(92, 184, 92, 0.25)' : 'rgba(212, 175, 55, 0.22)';
                active.cells.forEach(([x, y]) => ctx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                ctx.strokeStyle = active.isSingle ? '#7ee87e' : '#ffd700';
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
        }

        function updateTooltipContent() {
            const active = getActiveSelection();
            if (!active) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }

            const uniquePacks = new Set(active.cells.map(([x, y]) => {
                const val = State.cellAssignments[`${x},${y}`];
                return State.isCellCustom(val) ? 'Recolored' : (State.packs[val]?.name || 'Unknown');
            }));
            const sourceText = uniquePacks.size === 1 ? Array.from(uniquePacks)[0] : 'Mixed Packs';

            tooltip.style.borderColor = active.isSingle ? '#7ee87e' : '#d4af37';
            tooltip.innerHTML = '';

            tooltip.appendChild(el('div', {}, {}, [
                el('div', { text: active.title }, { fontWeight: '700', color: active.isSingle ? '#7ee87e' : '#ffd700', fontSize: '13px', textAlign: 'center' }),
                el('div', { text: `Source: ${sourceText}` }, { fontSize: '11px', color: '#bbb', textAlign: 'center' })
            ]));

            const maxDim = active.id === 'walls' ? 528 : (active.id === 'powerups' ? 320 : 260);
            const zoomScale = CanvasEngine.getPreviewScale(active.cells, maxDim, 2);
            const previewCanvas = CanvasEngine.renderCellsPreview(active.cells, CanvasEngine.compositeCanvas, zoomScale);
            previewCanvas.style.border = '1px solid #444';
            previewCanvas.style.backgroundColor = '#1e1e1e';
            tooltip.appendChild(previewCanvas);

            tooltip.style.visibility = 'hidden';
            tooltip.style.display = 'flex';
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
            tooltip.innerHTML = '';

            if (State.isShiftHeld) {
                const scope = State.hoveredAnimInfo.scope;
                const scopeTag = scope === 'cooldown' ? ' (Cooldown)' : (scope === 'active' ? ' (Active)' : '');
                const resolved = await ImageLoader.resolveExtraAssignment(item.file);
                tooltip.style.borderColor = '#7ee87e';
                tooltip.append(
                    el('div', { text: `${item.label}${scopeTag} (${item.file})` }, { fontWeight: '700', color: '#7ee87e', fontSize: '13px', textAlign: 'center' }),
                    el('div', { text: `Source: ${resolved.sourceName}` }, { fontSize: '11px', color: resolved.img ? '#bbb' : '#999', textAlign: 'center' })
                );
                if (resolved.img) {
                    const rowChildren = [];
                    if (scope !== 'cooldown') {
                        const active = el('div', { className: 'tp-mixer-anim-active' }, { width: '72px', height: '72px' });
                        setSafeBgUrl(active, resolved.url);
                        rowChildren.push(active);
                    }
                    if (scope !== 'active') {
                        const inactive = el('div', { className: 'tp-mixer-anim-inactive' }, { width: '72px', height: '72px' });
                        setSafeBgUrl(inactive, resolved.url);
                        rowChildren.push(inactive);
                    }
                    tooltip.appendChild(el('div', {}, { display: 'flex', gap: '6px', background: '#1e1e1e', border: '1px solid #444', padding: '4px' }, rowChildren));
                }
            } else {
                const resolvedList = await Promise.all(group.items.map(it => ImageLoader.resolveExtraAssignment(it.file)));
                const uniqueSources = new Set(resolvedList.map(r => r.sourceName));
                const sourceText = uniqueSources.size === 1 ? Array.from(uniqueSources)[0] : 'Mixed Packs';
                tooltip.style.borderColor = '#d4af37';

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
                        const a = el('div', { className: 'tp-mixer-anim-active' }, { width: '56px', height: '56px' });
                        const b = el('div', { className: 'tp-mixer-anim-inactive' }, { width: '56px', height: '56px' });
                        setSafeBgUrl(a, res.url);
                        setSafeBgUrl(b, res.url);
                        col.appendChild(el('div', {}, { display: 'flex', gap: '2px', background: '#1e1e1e', border: '1px solid #444', padding: '2px' }, [a, b]));
                    }
                    col.appendChild(el('span', { text: it.short }, { fontSize: '10px', color: '#aaa' }));
                    pairsRow.appendChild(col);
                });

                tooltip.append(
                    el('div', { text: group.name }, { fontWeight: '700', color: '#ffd700', fontSize: '13px', textAlign: 'center' }),
                    el('div', { text: `Source: ${sourceText}` }, { fontSize: '11px', color: '#bbb', textAlign: 'center' }),
                    pairsRow
                );
            }
            tooltip.append(
                el('div', { text: 'Click: swap • Right-click: recolor' }, {
                    fontSize: '10px', color: '#888', textAlign: 'center'
                })
            );
            tooltip.style.display = 'flex';
        }

        function refreshAnimHighlights() {
            const pHit = State.previewHoveredTarget;
            const pExtraFile = pHit?.kind === 'extra' ? pHit.file : null;
            const pExtraGroup = pExtraFile ? Config.ANIMATED_GROUPS.find(g => g.items.some(it => it.file === pExtraFile)) : null;
            const editFiles = RecolorBar.activeInfo?.kind === 'extra' ? RecolorBar.activeInfo.files : null;

            document.querySelectorAll('.tp-anim-group-box').forEach(box => {
                const groupObj = Config.ANIMATED_GROUPS.find(g => g.id === box.dataset.groupId);
                const isFlashing = savedFlashExtraFiles && groupObj?.items.some(it => savedFlashExtraFiles.has(it.file));
                const isEditingGroup = editFiles && groupObj?.items.every(it => editFiles.has(it.file));
                const isDirect = State.hoveredAnimInfo && State.hoveredAnimInfo.group.id === box.dataset.groupId && !State.isShiftHeld;
                const isPreviewGroup = pExtraGroup && pExtraGroup.id === box.dataset.groupId && !State.isShiftHeld;
                box.classList.toggle('tp-recolor-active-box', Boolean(isEditingGroup && !isFlashing));
                box.style.borderColor = isFlashing ? '#5cb85c' : (isEditingGroup ? '#00e5ff' : ((isDirect || isPreviewGroup) ? '#ffd700' : '#444'));
                box.style.backgroundColor = isFlashing ? '#1a2d1a' : ((isDirect || isPreviewGroup) ? '#232015' : '#141414');
            });
            document.querySelectorAll('.tp-anim-item-box').forEach(itemBox => {
                const isFlashing = savedFlashExtraFiles?.has(itemBox.dataset.file);
                const isEditingItem = editFiles?.size === 1 && editFiles.has(itemBox.dataset.file);
                const isMixedSubItem = Boolean(RecolorBar.activeInfo?.mixedFiles?.has(itemBox.dataset.file));
                const isDirect = State.hoveredAnimInfo && State.hoveredAnimInfo.item.file === itemBox.dataset.file && State.isShiftHeld;
                const hoveredScope = isDirect ? State.hoveredAnimInfo.scope : null;
                const isPreviewItem = pExtraFile === itemBox.dataset.file;

                itemBox.classList.toggle('tp-recolor-active-box', Boolean(isEditingItem && !isFlashing));
                itemBox.style.borderColor = isFlashing ? '#5cb85c' : (isEditingItem ? '#00e5ff' : (isMixedSubItem ? '#ffd166' : ((isDirect && !hoveredScope) ? '#7ee87e' : (isPreviewItem ? '#00e5ff' : '#333'))));
                itemBox.style.backgroundColor = isFlashing ? '#1a2d1a' : ((isDirect && !hoveredScope) ? '#1a2a1a' : (isPreviewItem ? '#122830' : '#101010'));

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
            });
            document.querySelectorAll('.tp-static-extra-box').forEach(slotBox => {
                const isFlashing = savedFlashExtraFiles?.has(slotBox.dataset.file);
                const isEditingStatic = editFiles?.has(slotBox.dataset.file);
                slotBox.classList.toggle('tp-recolor-active-box', Boolean(isEditingStatic && !isFlashing));
                slotBox.style.borderColor = isFlashing ? '#5cb85c' : (isEditingStatic ? '#00e5ff' : '#444');
                slotBox.style.backgroundColor = isFlashing ? '#1a2d1a' : '#141414';
            });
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

                    State.isShiftHeld = e.shiftKey;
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
                    const clickedScope = (State.isShiftHeld && rawScope) ? rawScope : undefined;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    const targets = State.isShiftHeld ? [targetItem] : group.items;
                    const scopeTag = (State.isShiftHeld && clickedScope)
                    ? (clickedScope === 'cooldown' ? ' (Cooldown)' : ' (Active)')
                    : '';
                    const label = State.isShiftHeld ? `${targetItem.label}${scopeTag}` : group.name;
                    if (RecolorBar.isToolMode || e.altKey) {
                        RecolorBar.openForTarget({ kind: 'extra', title: label, items: targets, initialScope: clickedScope });
                        return;
                    }
                    Dialogs.openExtraPickerSubwindow(
                        label,
                        targets,
                        false,
                        () => syncAllUI(true),
                        () => RecolorBar.openForTarget({ kind: 'extra', title: label, items: targets, initialScope: clickedScope }),
                        State.isShiftHeld ? clickedScope : null
                    );
                });

                groupBox.addEventListener('contextmenu', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    State.isShiftHeld = e.shiftKey;
                    const { item: targetItem, scope: rawScope } = getHoveredInfo(e);
                    const clickedScope = (State.isShiftHeld && rawScope) ? rawScope : undefined;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    const targets = State.isShiftHeld ? [targetItem] : group.items;
                    const label = State.isShiftHeld ? targetItem.label : group.name;
                    RecolorBar.openForTarget({ kind: 'extra', title: label, items: targets, initialScope: clickedScope });
                });

                if (isAllDefault) {
                    Object.assign(groupBox.style, {
                        backgroundColor: '#141414', border: '2px solid #444', borderRadius: '6px',
                        padding: '6px 10px', minHeight: '46px', display: 'flex', alignItems: 'center',
                        justifyContent: 'space-between', gap: '10px', cursor: 'pointer'
                    });

                    attachFileDropZone(groupBox, group.items.map(it => it.file), async res => {
                        group.items.forEach(it => { State.extraAssignments[it.file] = res.dataUrl; State.clearExtraRecolor(it.file); });
                        syncAllUI(true);
                    });

                    groupBox.append(
                        el('div', { text: group.name }, { fontSize: '12px', fontWeight: '600', color: '#ddd' }),
                        el('div', { text: 'Default (TagPro Vanilla)' }, { fontSize: '11px', color: '#777' })
                    );
                    animBar.appendChild(groupBox);
                    return;
                }

                Object.assign(groupBox.style, {
                    backgroundColor: '#141414', border: '2px solid #444', borderRadius: '6px',
                    padding: '6px', display: 'flex', flexDirection: 'column', gap: '5px', cursor: 'pointer'
                });

                const itemsRow = el('div', {}, { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' });
                group.items.forEach(item => {
                    const activeDiv = el('div', { className: 'tp-mixer-anim-active' }, { aspectRatio: '1 / 1' });
                    const inactiveDiv = el('div', { className: 'tp-mixer-anim-inactive' }, { aspectRatio: '1 / 1' });
                    const caption = el('div', { text: item.short }, { fontSize: '10px', color: '#999' });
                    const pair = el('div', {}, {
                        display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2px', width: '100%', position: 'relative'
                    }, [activeDiv, inactiveDiv]);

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
                        backgroundColor: '#101010', border: '1px solid #333', borderRadius: '4px', padding: '3px',
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: '2px'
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
                    const thumb = el('div', {}, {
                        height: '44px', width: isSplats ? '154px' : '44px',
                        backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', imageRendering: 'pixelated',
                        border: '1px solid #333', backgroundColor: '#1e1e1e', boxSizing: 'border-box', flexShrink: '0'
                    });
                    setSafeBgUrl(thumb, res.url);
                    thumbHolder.appendChild(thumb);
                });

                const labelCol = el('div', {}, { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '3px' }, [
                    el('div', { text: item.label }, { fontSize: '12px', fontWeight: '600', color: '#ddd' }),
                    item.badge ? el('span', { text: item.badge, title: item.legacyNote || '' }, {
                        fontSize: '10px', fontWeight: '600', color: '#ffd166',
                        backgroundColor: '#362b16', border: '1px solid #8a6d28',
                        borderRadius: '3px', padding: '1px 5px'
                    }) : null
                ]);

                const slotBox = el('div', { className: 'tp-static-extra-box', 'data-file': item.file }, {
                    backgroundColor: '#141414', border: '2px solid #444', borderRadius: '6px',
                    padding: '6px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer'
                }, [
                    labelCol,
                    thumbHolder
                ]);

                slotBox.addEventListener('mouseenter', async e => {
                    slotBox.style.borderColor = '#ffd700';
                    slotBox.style.backgroundColor = '#232015';
                    tooltip.style.borderColor = '#d4af37';
                    tooltip.innerHTML = '';
                    MapPreview.setExternalHighlight({ cellKeys: null, files: new Set([item.file]), isSingle: false });

                    const res = await ImageLoader.resolveExtraAssignment(item.file);
                    tooltip.append(
                        el('div', { text: `${item.label} (${item.file})` }, { fontWeight: '700', color: '#ffd700', fontSize: '13px', textAlign: 'center' }),
                        el('div', { text: `Source: ${res.sourceName}` }, { fontSize: '11px', color: res.img ? '#bbb' : '#999', textAlign: 'center' })
                    );
                    if (res.img) {
                        const isSplats = item.file === 'splats.png';
                        tooltip.appendChild(el('img', { src: res.url }, {
                            width: isSplats ? '336px' : '96px', height: '96px', imageRendering: 'pixelated',
                            border: '1px solid #444', background: '#1e1e1e'
                        }));
                    }
                    tooltip.append(
                        el('div', { text: 'Click: swap • Right-click: recolor' }, {
                            fontSize: '10px', color: '#888', textAlign: 'center'
                        })
                    );
                    tooltip.style.display = 'flex';
                    positionTooltip(e);
                });

                slotBox.addEventListener('mousemove', positionTooltip);
                slotBox.addEventListener('mouseleave', () => {
                    slotBox.style.borderColor = '#444';
                    slotBox.style.backgroundColor = '#141414';
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    MapPreview.setExternalHighlight(null);
                });
                slotBox.addEventListener('click', e => {
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    MapPreview.setExternalHighlight(null);
                    if (RecolorBar.isToolMode || e.altKey) {
                        RecolorBar.openForTarget({ kind: 'extra', title: item.label, items: [item] });
                        return;
                    }
                    Dialogs.openExtraPickerSubwindow(
                        item.label,
                        [item],
                        true,
                        () => syncAllUI(true),
                        () => RecolorBar.openForTarget({ kind: 'extra', title: item.label, items: [item] })
                    );
                });
                slotBox.addEventListener('contextmenu', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    MapPreview.setExternalHighlight(null);
                    RecolorBar.openForTarget({ kind: 'extra', title: item.label, items: [item] });
                });
                attachFileDropZone(slotBox, [item.file], async res => {
                    State.extraAssignments[item.file] = res.dataUrl;
                    State.clearExtraRecolor(item.file);
                    syncAllUI(true);
                });

                staticExtrasBar.appendChild(slotBox);
            });
        }

        const onKeyChange = e => {
            const hasSubModal = Boolean(document.querySelector('[data-tp-submodal="true"]'));
            if (e.key === 'Alt' && !hasSubModal) {
                e.preventDefault();
            }
            if (e.altKey !== State.isAltHeld) {
                State.isAltHeld = e.altKey && !hasSubModal;
                RecolorBar.syncCursors();
            }
            if (e.shiftKey !== State.isShiftHeld) {
                State.isShiftHeld = e.shiftKey;
                if (State.hoveredCell) {
                    redrawMainCanvas();
                    updateTooltipContent();
                    tooltip.style.visibility = 'visible';
                    syncPreviewExternalHighlight();
                }
                if (State.hoveredAnimInfo) {
                    refreshAnimHighlights();
                    updateAnimTooltipContent();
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
                } else if (RecolorBar.isArmed) {
                    RecolorBar.setToolMode(false);
                } else {
                    cleanupModal();
                }
                return;
            }
            if (e.type === 'keydown' && (e.ctrlKey || e.metaKey)) {
                const tag = document.activeElement?.tagName;
                if (tag === 'INPUT' || tag === 'TEXTAREA' || RecolorBar.isEditing || document.querySelector('[data-tp-submodal="true"]')) return;

                const key = e.key.toLowerCase();
                if (key === 'z' && !e.shiftKey) {
                    e.preventDefault();
                    HistoryManager.undo(() => syncAllUI(false));
                } else if ((key === 'y' && !e.metaKey) || (key === 'z' && e.shiftKey)) {
                    e.preventDefault();
                    HistoryManager.redo(() => syncAllUI(false));
                }
            }
        };
        window.addEventListener('keydown', onKeyChange);
        window.addEventListener('keyup', onKeyChange);

        mainCanvas.addEventListener('mousemove', e => {
            State.isShiftHeld = e.shiftKey;
            const rect = mainCanvas.getBoundingClientRect();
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
            State.hoveredCell = null;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            redrawMainCanvas();
            syncPreviewExternalHighlight();
        });

        mainCanvas.addEventListener('click', e => {
            State.isShiftHeld = e.shiftKey;
            const active = getActiveSelection();
            if (!active) return;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            MapPreview.setExternalHighlight(null);
            if (RecolorBar.isToolMode || e.altKey) {
                RecolorBar.openForTarget({ kind: 'cells', id: active.id, title: active.title, cells: active.cells });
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

        mainCanvas.addEventListener('contextmenu', async e => {
            e.preventDefault();
            State.isShiftHeld = e.shiftKey;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            MapPreview.setExternalHighlight(null);

            if (e.shiftKey) {
                const active = getActiveSelection();
                if (!active) return;
                RecolorBar.openForTarget({ kind: 'cells', id: active.id, title: active.title, cells: active.cells });
                return;
            }

            const entries = await Dialogs.gatherExportableEntries();
            Dialogs.openApplyExportDialog(entries, { applyCustomTilesAsset, onAppliedToProfile: cleanupModal });
        });

        function cleanupModal() {
            MapPreview.stopLoop();
            MapPreview.clearCache();
            MapPreview.setHoveredTile(null);
            MapPreview.setExternalHighlight(null);
            State.hoveredCell = null;
            State.hoveredAnimInfo = null;
            State.previewHoveredTarget = null;
            window.removeEventListener('keydown', onKeyChange);
            window.removeEventListener('keyup', onKeyChange);
            document.removeEventListener('click', onDocClickCloseBase);
            window.removeEventListener('blur', onWinBlurCloseBase);
            Storage.setOnQuotaExceeded(null);
            RecolorBar.destroy();
            tooltip.remove();
            backdrop.remove();
            document.body.style.overflow = prevBodyOverflow;
        }

        closeBtn.addEventListener('click', cleanupModal);
        backdrop.addEventListener('click', e => {
            if (e.target === backdrop) {
                if (RecolorBar.isArmed) {
                    RecolorBar.setToolMode(false);
                    return;
                }
                cleanupModal();
            }
        });
        backdrop.addEventListener('contextmenu', e => {
            if (RecolorBar.isArmed) {
                e.preventDefault();
                e.stopPropagation();
                RecolorBar.setToolMode(false);
            }
        }, true);
        backdrop.addEventListener('dragover', e => e.preventDefault());
        backdrop.addEventListener('drop', e => e.preventDefault());

        const RecolorBar = (() => {
            let isToolMode = false;
            let activeTarget = null;
            let isPoppedOut = false;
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
            let previewSeq = 0;
            let previewRafPending = false;
            let thumbSyncTimer = null;

            let initialParams = null;
            let savedMetaSnapshot = null;
            let editPulseRaf = null;

            const DEFAULT_PARAMS = {
                hue: 0, sat: 100, bright: 100, contrast: 100,
                tintEnabled: false, tintColor: '#00e5ff', tintStrength: 0,
                circleMask: false, circleRadius: 19
            };
            const state = { ...DEFAULT_PARAMS, frameScope: 'all' };
            const isDefaultParams = (p = state) =>
            p.hue === 0 && p.sat === 100 && p.bright === 100 && p.contrast === 100 && !p.tintEnabled && !p.circleMask;
            const areParamsEqual = (a, b) => Boolean(a && b)
            && a.hue === b.hue
            && a.sat === b.sat
            && a.bright === b.bright
            && a.contrast === b.contrast
            && Boolean(a.tintEnabled) === Boolean(b.tintEnabled)
            && (!a.tintEnabled || (a.tintColor === b.tintColor && a.tintStrength === b.tintStrength))
            && Boolean(a.circleMask) === Boolean(b.circleMask)
            && (!a.circleMask || a.circleRadius === b.circleRadius);
            const extractColorParams = (p = state) => ({
                hue: p.hue, sat: p.sat, bright: p.bright, contrast: p.contrast,
                tintEnabled: p.tintEnabled, tintColor: p.tintColor, tintStrength: p.tintStrength,
                circleMask: p.circleMask, circleRadius: p.circleRadius
            });
            const toFilterOpts = p => ({
                hue: p.hue, sat: p.sat, bright: p.bright, contrast: p.contrast,
                tintColor: p.tintColor, tintAlpha: p.tintEnabled ? (p.tintStrength / 100) : 0
            });

            const gripHandle = el('span', { text: '⋮⋮', title: 'Drag to pop out / move Recolor bar' }, {
                color: '#888', fontSize: '13px', cursor: 'grab', userSelect: 'none', paddingRight: '4px'
            });
            const targetBadge = el('strong', { text: 'No target selected' }, {
                fontSize: '12px', color: '#ffd700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: '0'
            });
            const saveToast = el('span', {}, {
                fontSize: '11px', fontWeight: '600', color: '#8ce68c', backgroundColor: '#1c3320',
                border: '1px solid #3c6e44', borderRadius: '4px', padding: '1px 7px', opacity: '0',
                transition: 'opacity 0.2s ease', pointerEvents: 'none', whiteSpace: 'nowrap', flexShrink: '0'
            });
            const mixedEditBadge = el('span', {
                text: '⚠ Mixed edits',
                title: 'Mixed edits — clicking Done will overwrite individual edits across all items in this group'
            }, {
                display: 'none',
                fontSize: '10.5px',
                fontWeight: '600',
                color: '#ffd166',
                backgroundColor: '#3a2e12',
                border: '1px solid #8a6d24',
                borderRadius: '4px',
                padding: '2px 6px',
                whiteSpace: 'nowrap',
                flexShrink: '0'
            });

            const dockBtn = el('button', { className: 'tp-btn', text: '📌 Dock', title: 'Dock Recolor bar back into top bar' }, {
                padding: '2px 7px', fontSize: '11px', display: 'none', whiteSpace: 'nowrap'
            });
            const revertOpenBtn = el('button', {
                className: 'tp-btn',
                text: '↺ Revert',
                title: 'Revert sliders back to how this item looked when you opened Recolor',
                disabled: true
            }, { padding: '2px 7px', fontSize: '11px' });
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

            const bar = el('div', {}, {
                display: 'none', flexDirection: 'column', gap: '7px',
                backgroundColor: '#181a1f', border: '2px solid #00e5ff', borderRadius: '6px',
                padding: '8px 10px', width: `${Config.COLS * Config.TILE_SIZE}px`, maxWidth: '94vw',
                boxSizing: 'border-box', transition: 'border-color 0.25s ease', zIndex: '10002'
            });
            bar.addEventListener('contextmenu', e => e.preventDefault());

            function flashSavedFeedback(savedTitle, pulsePayload) {
                saveToast.textContent = `✓ Applied to ${savedTitle}`;
                saveToast.style.color = '#8ce68c';
                saveToast.style.backgroundColor = '#1c3320';
                saveToast.style.borderColor = '#3c6e44';
                saveToast.style.boxShadow = 'none';
                saveToast.style.opacity = '1';
                bar.style.borderColor = '#5cb85c';
                if (toastTimer) clearTimeout(toastTimer);
                if (barBorderTimer) clearTimeout(barBorderTimer);
                toastTimer = setTimeout(() => { saveToast.style.opacity = '0'; }, 1900);
                barBorderTimer = setTimeout(() => { bar.style.borderColor = '#00e5ff'; }, 900);
                triggerTargetSavePulse(pulsePayload);
            }

            function flashInfoToast(msg) {
                saveToast.textContent = msg;
                saveToast.style.color = '#ffe082';
                saveToast.style.backgroundColor = '#3a2a12';
                saveToast.style.borderColor = '#d4af37';
                saveToast.style.boxShadow = '0 0 8px rgba(255, 209, 102, 0.45)';
                saveToast.style.opacity = '1';
                bar.style.borderColor = '#ffd166';
                if (toastTimer) clearTimeout(toastTimer);
                if (barBorderTimer) clearTimeout(barBorderTimer);
                toastTimer = setTimeout(() => {
                    saveToast.style.opacity = '0';
                    saveToast.style.boxShadow = 'none';
                }, 4000);
                barBorderTimer = setTimeout(() => { bar.style.borderColor = '#00e5ff'; }, 1400);
            }

            function dockInline() {
                isPoppedOut = false;
                dockBtn.style.display = 'none';
                Object.assign(bar.style, {
                    position: 'static', left: '', top: '', width: `${Config.COLS * Config.TILE_SIZE}px`,
                    boxShadow: 'none'
                });
            }

            function popOutAt(left, top) {
                isPoppedOut = true;
                dockBtn.style.display = 'inline-block';
                Object.assign(bar.style, {
                    position: 'fixed',
                    left: `${Math.max(8, Math.min(window.innerWidth - 560, left))}px`,
                    top: `${Math.max(8, Math.min(window.innerHeight - 130, top))}px`,
                    width: '550px',
                    boxShadow: '0 10px 28px rgba(0, 0, 0, 0.85)'
                });
            }

            dockBtn.addEventListener('click', dockInline);
            const onWinResizeClamp = () => {
                if (!isPoppedOut) return;
                const rect = bar.getBoundingClientRect();
                popOutAt(rect.left, rect.top);
            };
            const onBeforeUnloadFlush = () => { if (draftSaveTimer) persistDraft(true); };
            window.addEventListener('resize', onWinResizeClamp);
            window.addEventListener('beforeunload', onBeforeUnloadFlush);

            let dragStart = null;
            gripHandle.addEventListener('pointerdown', e => {
                if (e.button !== 0) return;
                e.preventDefault();
                const rect = bar.getBoundingClientRect();
                dragStart = { mouseX: e.clientX, mouseY: e.clientY, boxX: rect.left, boxY: rect.top };
                gripHandle.style.cursor = 'grabbing';
                gripHandle.setPointerCapture(e.pointerId);
            });
            gripHandle.addEventListener('pointermove', e => {
                if (!dragStart) return;
                const dx = e.clientX - dragStart.mouseX;
                const dy = e.clientY - dragStart.mouseY;
                if (!isPoppedOut && Math.hypot(dx, dy) >= 12) {
                    popOutAt(dragStart.boxX + dx, dragStart.boxY + dy);
                } else if (isPoppedOut) {
                    popOutAt(dragStart.boxX + dx, dragStart.boxY + dy);
                }
            });
            const endGripDrag = e => {
                if (e?.pointerId !== undefined && gripHandle.hasPointerCapture?.(e.pointerId)) {
                    gripHandle.releasePointerCapture(e.pointerId);
                }
                dragStart = null;
                gripHandle.style.cursor = 'grab';
            };
            gripHandle.addEventListener('pointerup', endGripDrag);
            gripHandle.addEventListener('pointercancel', endGripDrag);

            const makeSlider = (label, min, max, step, unit, defaultVal, getter, setter) => {
                const valSpan = el('span', { text: `${getter()}${unit}` }, { fontSize: '11px', color: '#bbb', minWidth: '38px', textAlign: 'right' });
                const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(getter()) }, {
                    flex: '1', accentColor: '#ffd700', cursor: 'pointer', minWidth: '70px'
                });
                const resetThis = () => {
                    if (getter() === defaultVal) return;
                    setter(defaultVal);
                    input.value = String(defaultVal);
                    valSpan.textContent = `${defaultVal}${unit}`;
                    scheduleLivePreview();
                };
                const applyVal = raw => {
                    const clamped = Math.max(min, Math.min(max, Math.round(raw / step) * step));
                    if (clamped === getter()) return;
                    setter(clamped);
                    input.value = String(clamped);
                    valSpan.textContent = `${clamped}${unit}`;
                    scheduleLivePreview();
                };
                input.addEventListener('input', () => applyVal(Number(input.value)));
                const wrap = el('label', { title: `Scroll to nudge (±${step}${unit}, Shift ±${step * 5}${unit}) • Right-click or double-click to reset ${label}` }, {
                    display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', color: '#ccc'
                }, [
                    el('span', { text: label }, { minWidth: '52px', fontWeight: '600' }),
                    input,
                    valSpan
                ]);
                wrap.addEventListener('wheel', e => {
                    e.preventDefault();
                    e.stopPropagation();
                    const dir = e.deltaY < 0 ? 1 : -1;
                    applyVal(getter() + dir * step * (e.shiftKey ? 5 : 1));
                }, { passive: false });
                wrap.addEventListener('contextmenu', e => { e.preventDefault(); resetThis(); });
                wrap.addEventListener('dblclick', e => { e.preventDefault(); resetThis(); });
                return {
                    wrap,
                    sync: () => { input.value = String(getter()); valSpan.textContent = `${getter()}${unit}`; }
                };
            };

            const hueCtl = makeSlider('Hue', -180, 180, 1, '°', 0, () => state.hue, v => { state.hue = v; });
            const satCtl = makeSlider('Sat', 0, 400, 1, '%', 100, () => state.sat, v => { state.sat = v; });
            const briCtl = makeSlider('Bright', 25, 300, 1, '%', 100, () => state.bright, v => { state.bright = v; });
            const conCtl = makeSlider('Contrast', 25, 300, 1, '%', 100, () => state.contrast, v => { state.contrast = v; });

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

            const tintCb = el('input', { type: 'checkbox', checked: false }, { accentColor: '#ffd700', cursor: 'pointer', margin: '0' });
            const tintLabel = el('label', { title: 'Right-click to reset Colorize / Tint' }, {
                display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: '600', color: '#ccc', cursor: 'pointer'
            }, [tintCb, el('span', { text: 'Colorize / Tint' })]);
            const tintPicker = el('input', { type: 'color', value: state.tintColor }, {
                width: '24px', height: '20px', padding: '0', border: '1px solid #555', background: 'none', cursor: 'pointer'
            });
            const tintStrInput = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(state.tintStrength) }, {
                width: '65px', accentColor: '#ffd700', cursor: 'pointer'
            });
            const tintValSpan = el('span', { text: `${state.tintStrength}%` }, { fontSize: '11px', color: '#bbb', minWidth: '30px' });
            const resetTintSection = e => {
                e.preventDefault();
                if (!state.tintEnabled && state.tintColor === DEFAULT_PARAMS.tintColor && state.tintStrength === 0) return;
                state.tintEnabled = false;
                state.tintColor = DEFAULT_PARAMS.tintColor;
                state.tintStrength = 0;
                tintCb.checked = false;
                tintPicker.value = state.tintColor;
                tintStrInput.value = '0';
                tintValSpan.textContent = '0%';
                scheduleLivePreview();
            };
            const resetTintStrengthOnly = e => {
                e.preventDefault();
                e.stopPropagation();
                const targetStr = state.tintEnabled ? 60 : 0;
                if (state.tintStrength === targetStr) return;
                state.tintStrength = targetStr;
                tintStrInput.value = String(targetStr);
                tintValSpan.textContent = `${targetStr}%`;
                scheduleLivePreview();
            };
            [tintLabel, tintPicker].forEach(node => {
                node.title = 'Right-click to reset Colorize / Tint';
                node.addEventListener('contextmenu', resetTintSection);
            });
            [tintStrInput, tintValSpan].forEach(node => {
                node.title = 'Scroll to nudge (±1%, Shift ±5%) • Right-click or double-click to reset';
                node.addEventListener('contextmenu', resetTintStrengthOnly);
                node.addEventListener('dblclick', resetTintStrengthOnly);
            });

            const maskCb = el('input', { type: 'checkbox', checked: false }, { accentColor: '#ffd700', cursor: 'pointer', margin: '0' });
            const maskLabel = el('label', { title: 'Punch out square background into a transparent circle • Right-click to reset' }, {
                display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: '600', color: '#ccc', cursor: 'pointer'
            }, [maskCb, el('span', { text: 'Circle Mask' })]);
            const maskRadInput = el('input', { type: 'range', min: '14', max: '20', step: '0.5', value: String(state.circleRadius) }, {
                width: '60px', accentColor: '#ffd700', cursor: 'pointer'
            });
            const maskValSpan = el('span', { text: `${state.circleRadius}px` }, { fontSize: '11px', color: '#bbb', minWidth: '34px' });
            const resetMaskSection = e => {
                e.preventDefault();
                const defaultRad = Math.max(Number(maskRadInput.min), DEFAULT_PARAMS.circleRadius);
                if (!state.circleMask && state.circleRadius === defaultRad) return;
                state.circleMask = false;
                state.circleRadius = defaultRad;
                maskCb.checked = false;
                maskRadInput.value = String(defaultRad);
                maskValSpan.textContent = `${defaultRad}px`;
                scheduleLivePreview();
            };
            [maskLabel, maskRadInput, maskValSpan].forEach(node => {
                node.title = 'Right-click to reset Circle Mask';
                node.addEventListener('contextmenu', resetMaskSection);
            });

            const frameScopeSelect = el('select', { className: 'tp-input', title: 'Choose which frames of 200×40 portal/boost sheets to recolor' }, {
                padding: '1px 4px', fontSize: '11px', height: '22px', cursor: 'pointer'
            }, [
                el('option', { value: 'all', text: 'All' }),
                el('option', { value: 'active', text: 'Active (1–4)' }),
                el('option', { value: 'cooldown', text: 'Cooldown (5)' })
            ]);
            frameScopeSelect.addEventListener('change', async () => {
                const nextScope = frameScopeSelect.value;
                const prevScope = state.frameScope || 'all';
                if (nextScope === prevScope || !activeTarget) return;

                if (activeTarget.kind === 'cells') {
                    if (activeTarget.id !== 'flags') return;
                    const prevCells = getScopedCells();
                    if (!areParamsEqual(state, initialParams) && prevCells.length > 0) {
                        const savedParams = extractColorParams(state);
                        if (isDefaultParams()) {
                            prevCells.forEach(([x, y]) => {
                                State.cellAssignments[`${x},${y}`] = activeTarget.origSources.get(`${x},${y}`);
                                State.clearCellRecolor(x, y);
                            });
                        } else {
                            const T = Config.TILE_SIZE;
                            const box = CanvasEngine.getBoundingBox(prevCells);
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
                            if (state.circleMask) {
                                CanvasEngine.applyCircleMask(filtered.getContext('2d'), bw, bh, { radius: state.circleRadius, isMarsBall: false });
                            }

                            const outCanvas = document.createElement('canvas');
                            outCanvas.width = bw;
                            outCanvas.height = bh;
                            const outCtx = outCanvas.getContext('2d');
                            prevCells.forEach(([x, y]) => {
                                const lx = (x - box.minX) * T;
                                const ly = (y - box.minY) * T;
                                outCtx.drawImage(filtered, lx, ly, T, T, lx, ly, T, T);
                            });

                            const dataUrl = outCanvas.toDataURL('image/png');
                            const img = await ImageLoader.loadExternalCORS(dataUrl);
                            if (img) CanvasEngine.registerCustomCellImage(dataUrl, img, box);
                            prevCells.forEach(([x, y]) => {
                                State.cellAssignments[`${x},${y}`] = dataUrl;
                                State.recolorMeta[`cell:${x},${y}`] = {
                                    source: activeTarget.origSources.get(`${x},${y}`),
                                    params: { ...savedParams }
                                };
                            });
                        }
                        prevCells.forEach(([x, y]) => {
                            activeTarget.prevAssignments.set(`${x},${y}`, State.cellAssignments[`${x},${y}`]);
                        });
                        await syncAllUI(true);
                        savedMetaSnapshot = JSON.parse(JSON.stringify(State.recolorMeta));
                        const scopeLabel = prevScope === 'active' ? 'In Base' : (prevScope === 'cooldown' ? 'Taken' : 'All');
                        flashSavedFeedback(`${activeTarget.title} (${scopeLabel})`, { cells: prevCells });
                    }

                    state.frameScope = nextScope;
                    const nextCells = getScopedCells();
                    const firstCell = nextCells.at(0) || activeTarget.cells.at(0);
                    const firstMeta = firstCell ? State.recolorMeta[`cell:${firstCell.at(0)},${firstCell.at(1)}`] : null;
                    loadParams({ ...DEFAULT_PARAMS, ...(firstMeta?.params || {}), frameScope: nextScope });
                    initialParams = extractColorParams(state);
                    redrawMainCanvas();
                    persistDraft(true);
                    triggerScopePulse();
                    return;
                }

                if (activeTarget.kind !== 'extra') return;

                if (!areParamsEqual(state, initialParams)) {
                    const curColor = extractColorParams(state);
                    for (const item of activeTarget.items) {
                        const existing = activeTarget.scopeParams.get(item.file) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                        if (prevScope === 'active') existing.active = { ...curColor };
                        else if (prevScope === 'cooldown') existing.cooldown = { ...curColor };
                        else { existing.active = { ...curColor }; existing.cooldown = { ...curColor }; }
                        activeTarget.scopeParams.set(item.file, existing);

                        const bothDefault = isDefaultParams(existing.active) && isDefaultParams(existing.cooldown);
                        if (bothDefault) {
                            State.extraAssignments[item.file] = activeTarget.origSources.get(item.file) ?? null;
                            State.clearExtraRecolor(item.file);
                        } else {
                            State.recolorMeta[`extra:${item.file}`] = {
                                source: activeTarget.origSources.get(item.file) ?? null,
                                activeParams: { ...existing.active },
                                cooldownParams: { ...existing.cooldown }
                            };
                        }
                        activeTarget.prevAssignments.set(item.file, State.extraAssignments[item.file] ?? null);
                    }
                    await syncAllUI(true);
                    savedMetaSnapshot = JSON.parse(JSON.stringify(State.recolorMeta));
                    const scopeLabel = prevScope === 'active' ? 'Active' : (prevScope === 'cooldown' ? 'Cooldown' : 'All');
                    flashSavedFeedback(`${activeTarget.title} (${scopeLabel})`, { files: activeTarget.items.map(it => it.file) });
                }

                state.frameScope = nextScope;
                const firstFile = activeTarget.items[0]?.file;
                const firstScoped = activeTarget.scopeParams.get(firstFile) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                const nextParams = nextScope === 'cooldown' ? firstScoped.cooldown : firstScoped.active;
                loadParams({ ...nextParams, frameScope: nextScope });
                initialParams = extractColorParams(state);
                persistDraft(true);
                triggerScopePulse();
            });
            frameScopeSelect.style.minWidth = '104px';
            const frameScopeWrap = el('div', {}, {
                display: 'none', alignItems: 'center', marginLeft: 'auto'
            }, [frameScopeSelect]);
            const syncScopeLabels = isFlags => {
                frameScopeSelect.options[0].text = isFlags ? 'All Flags' : 'All Frames';
                frameScopeSelect.options[1].text = isFlags ? 'In Base' : 'Active (1–4)';
                frameScopeSelect.options[2].text = isFlags ? 'Taken' : 'Cooldown (5)';
            };
            const getScopedCells = () => {
                if (!activeTarget || activeTarget.kind !== 'cells') return [];
                if (activeTarget.id !== 'flags' || state.frameScope === 'all') return activeTarget.cells;
                const targetRow = state.frameScope === 'active' ? 1 : 2;
                return activeTarget.cells.filter(([, y]) => y === targetRow);
            };

            maskCb.addEventListener('change', () => { state.circleMask = maskCb.checked; scheduleLivePreview(); });
            maskRadInput.addEventListener('input', () => {
                state.circleRadius = Number(maskRadInput.value);
                maskValSpan.textContent = `${state.circleRadius}px`;
                if (!state.circleMask) { state.circleMask = true; maskCb.checked = true; }
                scheduleLivePreview();
            });

            tintCb.addEventListener('change', () => {
                state.tintEnabled = tintCb.checked;
                if (state.tintEnabled && state.tintStrength === 0) {
                    state.tintStrength = 60;
                    tintStrInput.value = '60';
                    tintValSpan.textContent = '60%';
                } else if (!state.tintEnabled) {
                    state.tintStrength = 0;
                    tintStrInput.value = '0';
                    tintValSpan.textContent = '0%';
                }
                scheduleLivePreview();
            });
            tintPicker.addEventListener('input', () => {
                state.tintColor = tintPicker.value;
                if (!state.tintEnabled) {
                    state.tintEnabled = true;
                    tintCb.checked = true;
                    if (state.tintStrength === 0) {
                        state.tintStrength = 60;
                        tintStrInput.value = '60';
                        tintValSpan.textContent = '60%';
                    }
                }
                scheduleLivePreview();
            });
            tintStrInput.addEventListener('input', () => {
                state.tintStrength = Number(tintStrInput.value);
                tintValSpan.textContent = `${state.tintStrength}%`;
                state.tintEnabled = state.tintStrength > 0;
                tintCb.checked = state.tintEnabled;
                scheduleLivePreview();
            });

            tintStrInput.addEventListener('wheel', e => {
                e.preventDefault();
                e.stopPropagation();
                const dir = e.deltaY < 0 ? 1 : -1;
                const next = Math.max(0, Math.min(100, state.tintStrength + dir * (e.shiftKey ? 5 : 1)));
                if (next === state.tintStrength) return;
                state.tintStrength = next;
                tintStrInput.value = String(next);
                tintValSpan.textContent = `${next}%`;
                state.tintEnabled = next > 0;
                tintCb.checked = state.tintEnabled;
                scheduleLivePreview();
            }, { passive: false });

            maskRadInput.addEventListener('wheel', e => {
                e.preventDefault();
                e.stopPropagation();
                const minR = Number(maskRadInput.min);
                const maxR = Number(maskRadInput.max);
                const dir = e.deltaY < 0 ? 1 : -1;
                const next = Math.max(minR, Math.min(maxR, Math.round((state.circleRadius + dir * (e.shiftKey ? 1 : 0.5)) * 2) / 2));
                if (next === state.circleRadius && state.circleMask) return;
                state.circleRadius = next;
                maskRadInput.value = String(next);
                maskValSpan.textContent = `${next}px`;
                if (!state.circleMask) { state.circleMask = true; maskCb.checked = true; }
                scheduleLivePreview();
            }, { passive: false });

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
                state.circleRadius = Math.max(Number(maskRadInput.min), Number(state.circleRadius) || DEFAULT_PARAMS.circleRadius);
                hueCtl.sync(); satCtl.sync(); briCtl.sync(); conCtl.sync();
                tintCb.checked = state.tintEnabled;
                tintPicker.value = state.tintColor;
                tintStrInput.value = String(state.tintStrength);
                tintValSpan.textContent = `${state.tintStrength}%`;
                maskCb.checked = state.circleMask; maskRadInput.value = String(state.circleRadius); maskValSpan.textContent = `${state.circleRadius}px`;
                frameScopeSelect.value = state.frameScope || 'all';
                revertOpenBtn.disabled = !initialParams || areParamsEqual(state, initialParams);
                syncHueTintState();
            };

            const getFilterOpts = () => toFilterOpts(state);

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
                    if (previewCb.checked) MapPreview.render();
                } else if (activeTarget.kind === 'extra') {
                    const T = Config.TILE_SIZE;
                    const scope = state.frameScope || 'all';
                    const curColor = extractColorParams(state);
                    const pendingThumbFiles = [];
                    for (const item of activeTarget.items) {
                        const snapImg = activeTarget.extraSnapshots.get(item.file);
                        if (!snapImg) continue;
                        const savedScoped = activeTarget.scopeParams.get(item.file) || { active: { ...DEFAULT_PARAMS }, cooldown: { ...DEFAULT_PARAMS } };
                        const actP = (scope === 'active' || scope === 'all') ? curColor : savedScoped.active;
                        const cdP = (scope === 'cooldown' || scope === 'all') ? curColor : savedScoped.cooldown;

                        if (isDefaultParams(actP) && isDefaultParams(cdP)) {
                            delete State.liveExtraCanvases[item.file];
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
                        } else {
                            outCtx.drawImage(renderPass(actP), 0, 0);
                        }
                        pendingThumbFiles.push({ file: item.file, canvas: out });
                    }

                    if (pendingThumbFiles.length > 0) {
                        const applyLiveThumbs = () => {
                            for (const { file, canvas } of pendingThumbFiles) {
                                const dataUrl = canvas.toDataURL('image/png');
                                const itemBox = animBar.querySelector(`.tp-anim-item-box[data-file="${file}"]`);
                                if (itemBox) {
                                    const act = itemBox.querySelector('.tp-mixer-anim-active');
                                    const inact = itemBox.querySelector('.tp-mixer-anim-inactive');
                                    if (act) setSafeBgUrl(act, dataUrl);
                                    if (inact) setSafeBgUrl(inact, dataUrl);
                                }
                                const staticBox = staticExtrasBar.querySelector(`.tp-static-extra-box[data-file="${file}"]`);
                                if (staticBox) {
                                    const thumb = staticBox.querySelector('div[style*="background-size"]');
                                    if (thumb) setSafeBgUrl(thumb, dataUrl);
                                }
                            }
                        };

                        if (thumbSyncTimer) clearTimeout(thumbSyncTimer);
                        const targetRef = activeTarget;
                        if (!activeTarget.lastThumbPaint || (performance.now() - activeTarget.lastThumbPaint) >= 32) {
                            activeTarget.lastThumbPaint = performance.now();
                            applyLiveThumbs();
                        }
                        thumbSyncTimer = setTimeout(async () => {
                            thumbSyncTimer = null;
                            if (activeTarget !== targetRef) return;
                            applyLiveThumbs();
                            for (const { file, canvas } of pendingThumbFiles) {
                                const prevUrl = State.extraAssignments[file];
                                const dataUrl = canvas.toDataURL('image/png');
                                await ImageLoader.loadExternalCORS(dataUrl);
                                if (activeTarget !== targetRef) return;
                                if (State.isLocalDataUrl(prevUrl) && prevUrl !== dataUrl) {
                                    ImageLoader.evictExternalCache(prevUrl);
                                }
                                State.extraAssignments[file] = dataUrl;
                            }
                        }, 140);
                    }
                    if (previewCb.checked) MapPreview.render();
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
                State.liveExtraCanvases = {};
                if (activeTarget.kind === 'cells') {
                    for (const [key, val] of activeTarget.prevAssignments.entries()) {
                        State.cellAssignments[key] = val;
                    }
                    if (savedMetaSnapshot) State.recolorMeta = JSON.parse(JSON.stringify(savedMetaSnapshot));
                    CanvasEngine.rebuildComposite();
                    redrawMainCanvas();
                    if (previewCb.checked) MapPreview.render();
                } else if (activeTarget.kind === 'extra') {
                    for (const item of activeTarget.items) {
                        State.extraAssignments[item.file] = activeTarget.prevAssignments.get(item.file) ?? null;
                    }
                    if (savedMetaSnapshot) State.recolorMeta = JSON.parse(JSON.stringify(savedMetaSnapshot));
                    refreshBottomBars();
                    if (previewCb.checked) {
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
                if (activeTarget && isSameTarget(activeTarget, nextTarget)) return;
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
                    const loadedParams = { ...DEFAULT_PARAMS, ...(firstMeta?.params || {}) };
                    if (isPhysicsBall && loadedParams.circleRadius < 19) loadedParams.circleRadius = 19;
                    if (isMars && !firstMeta?.params?.circleMask) loadedParams.circleRadius = 20;
                    loadParams(loadedParams);
                    initialParams = extractColorParams(state);

                    const unmodifiedComposite = document.createElement('canvas');
                    unmodifiedComposite.width = CanvasEngine.compositeCanvas.width;
                    unmodifiedComposite.height = CanvasEngine.compositeCanvas.height;
                    const uCtx = unmodifiedComposite.getContext('2d');
                    uCtx.drawImage(CanvasEngine.compositeCanvas, 0, 0);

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

                    activeTarget = { ...nextTarget, prevAssignments, origSources, unmodifiedComposite };
                } else {
                    const prevAssignments = new Map();
                    const origSources = new Map();
                    const extraSnapshots = new Map();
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
                    loadParams({ ...initParams, frameScope: initScope });
                    initialParams = extractColorParams(state);
                    activeTarget = { ...nextTarget, prevAssignments, origSources, extraSnapshots, scopeParams };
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
                activeTarget.mixedCells = mixedCells;
                activeTarget.mixedFiles = mixedFiles;
                mixedEditBadge.style.display = hasMixedEdits ? 'inline-block' : 'none';
                const isAnimSheetTarget = nextTarget.kind === 'extra' && nextTarget.items.every(it => it.file !== 'splats.png' && it.file !== 'gravitywell.png');
                const isFlagsGroup = nextTarget.kind === 'cells' && nextTarget.id === 'flags';
                syncScopeLabels(isFlagsGroup);
                frameScopeWrap.style.display = ((isAnimSheetTarget && !nextTarget.initialScope) || isFlagsGroup) ? 'inline-flex' : 'none';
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

                targetBadge.textContent = `Recoloring: ${activeTarget.title}`;
                bar.style.display = 'flex';
                bar.classList.remove('tp-recolor-bar-intro');
                void bar.offsetWidth;
                bar.classList.add('tp-recolor-bar-intro');
                syncToolButtonStyle();
                redrawMainCanvas();
                refreshAnimHighlights();
                if (hasRestoredDraft) {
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

            const RECOLOR_CURSOR = (() => {
                const ns = ['http:/', 'www.w3.org', '2000', 'svg'].join('/');
                const svg = `<svg xmlns="${ns}" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="none" stroke="#000" stroke-width="3"/><circle cx="12" cy="12" r="8" fill="none" stroke="#ffd700" stroke-width="1.5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="#000" stroke-width="3" stroke-linecap="round"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="#ffd700" stroke-width="1.5" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#ffd700"/></svg>`;
                return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, crosshair`;
            })();

            function syncToolButtonStyle() {
                const isArmed = isToolMode && !activeTarget;
                const isEditing = Boolean(activeTarget);

                recolorToolBtn.classList.toggle('tp-recolor-armed', isArmed);
                if (isArmed) {
                    recolorToolBtn.textContent = '🎨 Pick tiles...';
                    recolorToolBtn.style.borderColor = '#ffd700';
                    recolorToolBtn.style.color = '#ffd700';
                    recolorToolBtn.style.backgroundColor = '#2b2616';
                } else if (isEditing) {
                    recolorToolBtn.textContent = '🎨 Editing';
                    recolorToolBtn.style.borderColor = '#ffd700';
                    recolorToolBtn.style.color = '#ffd700';
                    recolorToolBtn.style.backgroundColor = '#2b2616';
                } else {
                    recolorToolBtn.textContent = '🎨 Recolor';
                    recolorToolBtn.style.borderColor = '#555';
                    recolorToolBtn.style.color = '#ddd';
                    recolorToolBtn.style.backgroundColor = '#2a2a2a';
                }

                if (isEditing) {
                    undoBtn.disabled = true;
                    redoBtn.disabled = true;
                } else {
                    syncUndoRedoButtons();
                }

                const altCursorActive = State.isAltHeld && !document.querySelector('[data-tp-submodal="true"]');
                const showRecolorCursor = isToolMode || altCursorActive;
                const targetCursor = showRecolorCursor ? RECOLOR_CURSOR : 'pointer';
                canvasWrap.style.cursor = targetCursor;
                document.querySelectorAll('.tp-anim-group-box, .tp-static-extra-box').forEach(box => {
                    box.style.cursor = targetCursor;
                });
                MapPreview.canvas.style.cursor = targetCursor;
            }

            function close() {
                if (scopePulseTimer) { clearTimeout(scopePulseTimer); scopePulseTimer = null; }
                scopePulseActive = false;

                if (thumbSyncTimer) { clearTimeout(thumbSyncTimer); thumbSyncTimer = null; }

                if (editPulseRaf) {
                    cancelAnimationFrame(editPulseRaf);
                    editPulseRaf = null;
                }
                activeTarget = null;
                State.liveExtraCanvases = {};
                isToolMode = false;
                syncToolButtonStyle();
                redrawMainCanvas();
                refreshAnimHighlights();
                loadParams(DEFAULT_PARAMS);
                mixedEditBadge.style.display = 'none';
                frameScopeWrap.style.display = 'none';
                bar.style.display = 'none';
                dockInline();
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
            applyBtn.addEventListener('click', () => commitCurrent(true));
            cancelBtn.addEventListener('click', async () => {
                clearCurrentDraft();
                await revertCurrent();
                close();
            });

            bar.append(
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [
                    gripHandle,
                    targetBadge,
                    saveToast,
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px', marginLeft: 'auto' }, [
                        mixedEditBadge, dockBtn, revertOpenBtn, resetSlidersBtn, cancelBtn, applyBtn
                    ])
                ]),
                el('div', {}, { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px 14px' }, [
                    hueCtl.wrap, satCtl.wrap, briCtl.wrap, conCtl.wrap
                ]),
                el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', borderTop: '1px solid #2e323b', paddingTop: '5px', height: '22px' }, [
                    tintLabel,
                    tintPicker,
                    tintStrInput,
                    tintValSpan,
                    el('span', { text: '|' }, { color: '#3b404c', margin: '0 2px' }),
                    maskLabel,
                    maskRadInput,
                    maskValSpan,
                    frameScopeWrap
                ])
            );

            return {
                bar,
                get isToolMode() { return isToolMode || Boolean(activeTarget); },
                get isArmed() { return isToolMode && !activeTarget; },
                get isEditing() { return Boolean(activeTarget); },
                get activeInfo() {
                    if (!activeTarget) return null;
                    return activeTarget.kind === 'cells'
                        ? { kind: 'cells', cells: getScopedCells(), mixedCells: activeTarget.mixedCells || [], scopePulse: scopePulseActive }
                    : { kind: 'extra', files: new Set(activeTarget.items.map(it => it.file)), mixedFiles: activeTarget.mixedFiles || new Set(), frameScope: state.frameScope || 'all', scopePulse: scopePulseActive };
                },
                get cursor() {
                    const altActive = State.isAltHeld && !document.querySelector('[data-tp-submodal="true"]');
                    return (isToolMode || altActive) ? RECOLOR_CURSOR : 'pointer';
                },
                setToolMode(val) {
                    isToolMode = Boolean(val);
                    syncToolButtonStyle();
                    if (!isToolMode && activeTarget) {
                        commitCurrent(true);
                    }
                },
                syncCursors: syncToolButtonStyle,
                openForTarget,
                commit: () => commitCurrent(true),
                close,
                destroy() {
                    window.removeEventListener('resize', onWinResizeClamp);
                    window.removeEventListener('beforeunload', onBeforeUnloadFlush);
                }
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
        const bgButtons = bgModes.map(m => {
            const b = el('button', { className: 'tp-btn', text: m.label }, { padding: '4px 6px', fontSize: '11px' });
            b.addEventListener('click', () => {
                CanvasEngine.setBgMode(m.id);
                syncBgButtons();
                redrawMainCanvas();
            });
            return { id: m.id, btn: b };
        });

        function syncBgButtons() {
            bgButtons.forEach(({ id, btn }) => {
                const active = CanvasEngine.bgMode === id;
                btn.style.borderColor = active ? '#ffd700' : '#555';
                btn.style.color = active ? '#ffd700' : '#ccc';
                btn.style.backgroundColor = active ? '#2b2616' : '#2a2a2a';
            });
        }
        syncBgButtons();

        const bgGroup = el('div', {}, {
            display: 'flex', alignItems: 'center', gap: '3px', marginLeft: 'auto'
        }, [
            el('span', { text: 'BG:' }, { fontSize: '11px', color: '#888', marginRight: '2px' }),
            ...bgButtons.map(x => x.btn)
        ]);

        const previewCb = el('input', { type: 'checkbox', checked: isPreviewOpenInit }, {
            accentColor: '#3a7bd5', cursor: 'pointer', margin: '0'
        });
        const previewToggleLabel = el('label', { title: 'Toggle Live Map Preview' }, {
            display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: '600',
            color: '#ccc', cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap',
            padding: '4px 7px', backgroundColor: '#252525', border: '1px solid #444', borderRadius: '4px'
        }, [previewCb, el('span', { text: 'Preview' })]);

        const recolorToolBtn = el('button', {
            className: 'tp-btn',
            text: '🎨 Recolor',
            title: 'Toggle Recolor tool (or Alt+Click anywhere / Right-Click extras & map preview)'
        }, { padding: '5px 8px', whiteSpace: 'nowrap' });
        recolorToolBtn.addEventListener('click', () => RecolorBar.setToolMode(!RecolorBar.isToolMode));

        [resetBtn, applyExportBtn].forEach(b => {
            b.style.padding = '5px 9px';
            b.style.whiteSpace = 'nowrap';
        });

        const topBarWidth = `${Config.COLS * Config.TILE_SIZE}px`;
        const centerControls = el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', margin: '0 auto' }, [baseWrapper, presetsBtn]);
        const headerRightCluster = el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [uploadStatusPill, closeBtn]);
        const headerTopRow = el('div', {}, { display: 'flex', alignItems: 'center', width: '100%' }, [title, centerControls, headerRightCluster]);
        const controls = el('div', {}, { display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: '5px', width: '100%' }, [
            resetBtn, undoBtn, redoBtn, recolorToolBtn, bgGroup, previewToggleLabel, applyExportBtn
        ]);
        const topBar = el('div', {}, {
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
            width: topBarWidth, maxWidth: '100%', borderBottom: '1px solid #333', paddingBottom: '10px'
        }, [headerTopRow, controls]);
        const footerLegend = el('div', {}, {
            display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '6px 14px', fontSize: '11px',
            color: '#999', borderTop: '1px solid #333', paddingTop: '8px', marginTop: 'auto', width: topBarWidth, maxWidth: '100%'
        }, [
            el('span', {}, {}, [el('b', { text: 'Click:' }, { color: '#ffd700' }), ' Swap Group']),
            el('span', {}, {}, [el('b', { text: 'Shift + Click:' }, { color: '#7ee87e' }), ' Single Tile / Frame']),
            el('span', {}, {}, [el('b', { text: 'Alt + Click:' }, { color: '#00e5ff' }), ' Recolor']),
            el('span', {}, {}, [el('b', { text: 'Shift + Apply:' }, { color: '#7ab8ff' }), ' Export / Download'])
        ]);

        const leftPane = el('div', {}, {
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px', flexShrink: '0'
        }, [topBar, workshopNotice, RecolorBar.bar, canvasWrap, animBar, staticExtrasBar, footerLegend]);

        const animToggleBtn = el('button', { className: 'tp-btn', text: MapPreview.isAnimating ? '❚❚' : '▶', title: 'Pause / Resume animations' }, {
            padding: '3px 7px', fontSize: '11px'
        });
        animToggleBtn.addEventListener('click', () => {
            MapPreview.setAnimating(!MapPreview.isAnimating);
            animToggleBtn.textContent = MapPreview.isAnimating ? '❚❚' : '▶';
        });

        const cleanBtn = el('button', { className: 'tp-btn', text: 'Clean' }, { padding: '3px 7px', fontSize: '11px' });
        const clutteredBtn = el('button', { className: 'tp-btn', text: 'Cluttered' }, { padding: '3px 7px', fontSize: '11px' });

        const previewCaption = el('div', {
            text: 'Switch to Cluttered to inspect all remaining tiles & effects.'
        }, { fontSize: '11px', color: '#888', textAlign: 'center', maxWidth: `${MapPreview.canvas.width}px`, lineHeight: '1.15' });

        function syncClutterButtons() {
            const c = MapPreview.isCluttered;
            cleanBtn.style.borderColor = !c ? '#ffd700' : '#555';
            cleanBtn.style.color = !c ? '#ffd700' : '#ccc';
            cleanBtn.style.backgroundColor = !c ? '#2b2616' : '#2a2a2a';
            clutteredBtn.style.borderColor = c ? '#ffd700' : '#555';
            clutteredBtn.style.color = c ? '#ffd700' : '#ccc';
            clutteredBtn.style.backgroundColor = c ? '#2b2616' : '#2a2a2a';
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
            el('strong', { text: 'Live Map Preview' }, { fontSize: '13px', color: '#ffd700' }),
            el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px' }, [resetBallsWrap, cleanBtn, clutteredBtn, animToggleBtn])
        ]);

        const previewCanvasWrap = el('div', {}, {
            border: '2px solid #555', backgroundColor: '#121212', alignSelf: 'center', lineHeight: '0'
        }, [MapPreview.canvas]);

        let lastPreviewPointer = null;
        let pointerDownPos = null;
        let isDraggingPreview = false;
        let suppressNextClick = false;
        let pendingDragBall = null;
        let pendingDragOffset = null;

        MapPreview.canvas.style.cursor = 'pointer';

        const updatePreviewHover = e => {
            if (isDraggingPreview || MapPreview.isDraggingBall) return;
            State.isShiftHeld = e.shiftKey;
            const rect = MapPreview.canvas.getBoundingClientRect();
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
            const hit = MapPreview.getHitTarget(px, py, State.isShiftHeld);
            const overBall = Boolean(MapPreview.findBallAt(px, py));

            const showRecolor = RecolorBar.isToolMode || (State.isAltHeld && !document.querySelector('[data-tp-submodal="true"]'));
            MapPreview.canvas.style.cursor = showRecolor ? RecolorBar.cursor : (overBall ? 'grab' : 'pointer');
            State.previewHoveredTarget = hit;
            MapPreview.setHoveredTile(hit ? hit.highlight : null);
            redrawMainCanvas();
            refreshAnimHighlights();

            if (!hit) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }

            tooltip.style.borderColor = hit.isSingle ? '#7ee87e' : '#d4af37';
            tooltip.innerHTML = '';
            tooltip.append(
                el('div', { text: hit.title }, {
                    fontWeight: '700', color: hit.isSingle ? '#7ee87e' : '#ffd700', fontSize: '13px', textAlign: 'center'
                }),
                el('div', { text: overBall ? 'Click: swap • Right-click: recolor • Drag: move' : 'Click: swap • Right-click: recolor' }, {
                    fontSize: '11px', color: '#bbb', textAlign: 'center'
                })
            );
            tooltip.style.visibility = 'hidden';
            tooltip.style.display = 'flex';
            positionTooltip(e);
        };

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
            const rect = MapPreview.canvas.getBoundingClientRect();
            const px = (e.clientX - rect.left) * (MapPreview.canvas.width / rect.width);
            const py = (e.clientY - rect.top) * (MapPreview.canvas.height / rect.height);
            pointerDownPos = { x: e.clientX, y: e.clientY };
            isDraggingPreview = false;
            suppressNextClick = false;
            pendingDragBall = MapPreview.findBallAt(px, py);
            pendingDragOffset = pendingDragBall ? { x: px - pendingDragBall.x, y: py - pendingDragBall.y } : null;
            if (pendingDragBall) MapPreview.canvas.setPointerCapture(e.pointerId);
        });

        MapPreview.canvas.addEventListener('pointermove', e => {
            const rect = MapPreview.canvas.getBoundingClientRect();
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
            const hit = MapPreview.getHitTarget(px, py, State.isShiftHeld);
            if (!hit) return;

            State.previewHoveredTarget = null;
            MapPreview.setHoveredTile(null);
            redrawMainCanvas();
            refreshAnimHighlights();
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';

            if (hit.kind === 'cells') {
                if (RecolorBar.isToolMode || e.altKey) {
                    RecolorBar.openForTarget({ kind: 'cells', id: hit.id, title: hit.title, cells: hit.cells });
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
                if (RecolorBar.isToolMode || e.altKey) {
                    RecolorBar.openForTarget({ kind: 'extra', title: hit.title, items: hit.items, initialScope: hit.initialScope });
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
                RecolorBar.openForTarget({ kind: 'cells', id: hit.id, title: hit.title, cells: hit.cells });
            } else if (hit.kind === 'extra') {
                RecolorBar.openForTarget({ kind: 'extra', title: hit.title, items: hit.items, initialScope: hit.initialScope });
            }
        });

        const rightPreviewPane = el('div', {}, {
            display: isPreviewOpenInit ? 'flex' : 'none',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '5px',
            borderLeft: '1px solid #383838',
            paddingLeft: '12px',
            flexShrink: '0'
        }, [previewHeader, previewCanvasWrap, previewCaption]);

        const syncPreviewVisibility = async open => {
            rightPreviewPane.style.display = open ? 'flex' : 'none';
            try { localStorage.setItem(Config.PREVIEW_OPEN_KEY, String(open)); } catch (_) {}
            if (open) {
                await MapPreview.refreshExtras();
                MapPreview.render();
                MapPreview.startLoop();
            } else {
                MapPreview.stopLoop();
            }
        };

        previewCb.addEventListener('change', () => syncPreviewVisibility(previewCb.checked));

        modal.style.flexDirection = 'row';
        modal.style.alignItems = 'stretch';
        modal.style.gap = '12px';
        modal.append(leftPane, rightPreviewPane);
        backdrop.appendChild(modal);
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

        HistoryManager.push();
        await syncAllUI(false);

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
                    workshopNotice.onclick = null;
                    workshopNotice.style.display = 'none';
                });

                const rightActions = el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: '0' }, [discardLink, dismissLink]);

                showWorkshopNotice(
                    `Unsaved recolor draft for "${target.title}"${extraCount} — click to resume.`,
                    rightActions,
                    0
                );
                workshopNotice.onclick = () => {
                    workshopNotice.onclick = null;
                    workshopNotice.style.display = 'none';
                    if (workshopNoticeTimer) clearTimeout(workshopNoticeTimer);
                    RecolorBar.openForTarget(target);
                };
            }
        }
        if (previewCb.checked) MapPreview.startLoop();
        Storage.seedUrlCacheFromPresets().then(() => syncUploadStatusPill());
    }

    function injectLauncherButton() {
        if (document.getElementById('tp-rpg-mixer-btn')) return;

        const btn = UIHelpers.el('button', { id: 'tp-rpg-mixer-btn', text: 'Texture Workshop' }, {
            backgroundColor: '#2d5a27',
            color: '#f0f0f0',
            border: '1px solid #4c8c44',
            borderRadius: '4px',
            padding: '7px 14px',
            fontFamily: 'sans-serif',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
            whiteSpace: 'nowrap'
        });
        btn.addEventListener('click', openMixerModal);

        const appRoot = document.querySelector('#root, main') || document.body;
        const heading = Array.from(appRoot.querySelectorAll('h1, h2, h3'))
        .find(h => h.textContent.trim().toLowerCase().includes('texture pack'));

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
            headerRow.append(heading, btn);
        } else {
            Object.assign(btn.style, {
                position: 'fixed',
                bottom: '18px',
                right: '18px',
                zIndex: '9999'
            });
            document.body.appendChild(btn);
        }
    }

    function hasTargetHeading() {
        const appRoot = document.querySelector('#root, main') || document.body;
        return Array.from(appRoot.querySelectorAll('h1, h2, h3'))
            .some(h => h.textContent.trim().toLowerCase().includes('texture pack'));
    }

    function tryBoot() {
        if (document.getElementById('tp-rpg-mixer-btn')) return true;
        if (hasTargetHeading()) {
            injectLauncherButton();
            return Boolean(document.getElementById('tp-rpg-mixer-btn'));
        }
        return false;
    }

    const bootObserver = new MutationObserver(() => {
        if (tryBoot()) bootObserver.disconnect();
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