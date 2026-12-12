// ==UserScript==
// @name         TagPro Texture Workshop
// @namespace    https://github.com/xLogicusx/tagpro-texture-workshop
// @description  Interactive RPG-inventory-style custom texture pack builder
// @author       Logicus
// @version      1.0.4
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
        TILE_SIZE: 40,
        COLS: 16,
        ROWS: 11,
        MAX_HISTORY: 40,
        STORAGE_KEY: 'tp_rpg_mixer_state_v1',
        RESET_PREFS_KEY: 'tp_rpg_mixer_reset_prefs_v1',
        PRESETS_KEY: 'tp_rpg_mixer_presets_v1',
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
                name: 'Portals (Neutral, Red, Blue)',
                items: [
                    { file: 'portal.png', label: 'Neutral Portal', short: 'Neutral', formLabel: 'Portal' },
                    { file: 'portalred.png', label: 'Red Portal', short: 'Red', formLabel: 'Portal (Red)' },
                    { file: 'portalblue.png', label: 'Blue Portal', short: 'Blue', formLabel: 'Portal (Blue)' }
                ]
            },
            {
                id: 'boosts',
                name: 'Boosts (Neutral, Red, Blue)',
                items: [
                    { file: 'speedpad.png', label: 'Neutral Boost', short: 'Neutral', formLabel: 'Speedpad' },
                    { file: 'speedpadred.png', label: 'Red Boost', short: 'Red', formLabel: 'Speedpad (Red)' },
                    { file: 'speedpadblue.png', label: 'Blue Boost', short: 'Blue', formLabel: 'Speedpad (Blue)' }
                ]
            }
        ],

        STATIC_EXTRAS: [
            { file: 'splats.png', label: 'Splats (840×240)', formLabel: 'Splats' },
            { file: 'gravitywell.png', label: 'Gravity Well Vortex (40×40)', formLabel: 'Gravity Well' }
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
        hoveredCell: null,
        hoveredAnimInfo: null,
        isShiftHeld: false,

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

        needsFileUpload() {
            if (this.isTilesModified()) return true;
            if (this.basePack?.slug === Config.CUSTOM_SLUG && this.isLocalDataUrl(this.basePack.url)) return true;
            return this.getModifiedLocalExtras().length > 0;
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
                    img.onload = () => { pack.img = img; resolve(img); };
                    img.onerror = () => { pack.imgPromise = null; resolve(null); };
                    img.src = pack.url;
                });
            }
            return pack.imgPromise;
        }

        function loadExtraImage(pack, file) {
            if (!pack) return Promise.resolve(null);
            if (file in pack.extras) return Promise.resolve(pack.extras[file]);
            if (pack.slug === Config.CUSTOM_SLUG) {
                pack.extras[file] = null;
                return Promise.resolve(null);
            }
            if (!pack.extraPromises) pack.extraPromises = {};
            if (!pack.extraPromises[file]) {
                pack.extraPromises[file] = new Promise(resolve => {
                    const img = new Image();
                    img.crossOrigin = 'anonymous';
                    img.onload = () => { pack.extras[file] = img; resolve(img); };
                    img.onerror = () => { pack.extras[file] = null; resolve(null); };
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
                return { img, url: img ? img.src : '', sourceName: State.isLocalDataUrl(val) ? 'Local File (Needs Upload)' : 'Custom URL' };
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

        return { loadExternalCORS, loadPackImage, loadExtraImage, resolveExtraAssignment, discoverPacksFromPage, checkFileDimensions, loadLocalImageFile };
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

        function serializeExtraValue(val) {
            if (val === null || val === undefined) return null;
            if (State.isLocalDataUrl(val)) return '__local_unhosted__';
            if (State.isCustomUrlAssignment(val)) return `${Config.CUSTOM_EXTRA_PREFIX}${val}`;
            return State.packs[val]?.slug ?? null;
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
                    const serialized = serializeExtraValue(val);
                    if (serialized === '__local_unhosted__') unhostedFiles.push(file);
                    else be[file] = serialized;
                }
                if (Object.keys(be).length > 0) data.be = be;
            }

            const cellGroups = {};
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const idx = State.cellAssignments[`${x},${y}`];
                    if (idx !== State.basePackIndex && State.packs[idx]) {
                        const slug = State.packs[idx].slug;
                        (cellGroups[slug] ||= []).push(y * Config.COLS + x);
                    }
                }
            }
            if (Object.keys(cellGroups).length > 0) data.c = cellGroups;

            const extraDiffs = {};
            for (const item of Config.ALL_EXTRA_ITEMS) {
                if (State.isExtraModified(item.file)) {
                    extraDiffs[item.file] = serializeExtraValue(State.extraAssignments[item.file]);
                }
            }
            if (Object.keys(extraDiffs).length > 0) data.e = extraDiffs;

            for (const [file, val] of Object.entries(extraDiffs)) {
                if (val === '__local_unhosted__') {
                    unhostedFiles.push(file);
                    delete extraDiffs[file];
                }
            }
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
            if (!token || token === '__default__') return null;
            if (typeof token === 'string' && token.startsWith(Config.CUSTOM_EXTRA_PREFIX)) {
                return token.slice(Config.CUSTOM_EXTRA_PREFIX.length);
            }
            return slugToIdx.has(token) ? slugToIdx.get(token) : null;
        }

        function saveState() {
            try {
                const payload = {
                    baseSlug: State.basePack?.slug,
                    cells: {},
                    extras: {}
                };
                for (const [key, idx] of Object.entries(State.cellAssignments)) {
                    if (State.packs[idx]) payload.cells[key] = State.packs[idx].slug;
                }
                for (const [file, val] of Object.entries(State.extraAssignments)) {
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
                localStorage.setItem(Config.STORAGE_KEY, JSON.stringify(payload));
            } catch (_) {}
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
                    }
                }

                const slugToIdx = new Map(State.packs.map((p, i) => [p.slug, i]));
                if (saved.baseSlug && slugToIdx.has(saved.baseSlug)) {
                    State.basePackIndex = slugToIdx.get(saved.baseSlug);
                }

                const usedIndices = new Set([State.basePackIndex]);
                if (saved.cells) {
                    for (const [key, slug] of Object.entries(saved.cells)) {
                        if (slugToIdx.has(slug)) {
                            const idx = slugToIdx.get(slug);
                            State.cellAssignments[key] = idx;
                            usedIndices.add(idx);
                        }
                    }
                }

                const customUrlPromises = [];
                if (saved.extras) {
                    for (const [file, token] of Object.entries(saved.extras)) {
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

                await Promise.all([
                    ...Array.from(usedIndices).map(idx => ImageLoader.loadPackImage(State.packs[idx])),
                    ...customUrlPromises
                ]);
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
        }        async function computeCanvasHash(canvas) {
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
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = Config.COLS * Config.TILE_SIZE;
            tempCanvas.height = Config.ROWS * Config.TILE_SIZE;
            const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });

            for (const p of presets) {
                let url = p.customTilesUrl || null;
                if (!url && p.code) {
                    const decoded = await ShareCodec.decode(p.code);
                    if (decoded?.data?.u) url = decoded.data.u;
                }
                if (!url || State.isLocalDataUrl(url) || existingUrls.has(url)) continue;

                const img = await ImageLoader.loadExternalCORS(url);
                if (!img) continue;
                tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
                tempCtx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
                const hash = await computeCanvasHash(tempCanvas);
                if (hash) {
                    saveCachedUrlForHash(hash, url);
                    existingUrls.add(url);
                }
            }
        }

        return { assignBaseExtras, saveState, loadSavedStateOrDefault, getPresets, setPresets, computeCanvasHash, getCachedUrlForHash, saveCachedUrlForHash, upgradeMatchingPresetWithUrl, seedUrlCacheFromPresets };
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

        function rebuildComposite() {
            compositeCtx.clearRect(0, 0, compositeCanvas.width, compositeCanvas.height);
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) {
                    const pack = State.packs[State.cellAssignments[`${x},${y}`]];
                    if (!pack || !pack.img) continue;
                    compositeCtx.drawImage(
                        pack.img,
                        x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE,
                        x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE
                    );
                }
            }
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

        return {
            compositeCanvas,
            rebuildComposite,
            strokePerimeter,
            getPreviewScale,
            renderCellsPreview,
            canvasToBlob,
            imageToBlob
        };
    })();

    // =========================================================================
    // 8. UNDO / REDO HISTORY
    // =========================================================================
    const HistoryManager = (() => {
        const stack = [];
        let index = -1;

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
            const cellsBySlug = {};
            for (const [key, idx] of Object.entries(State.cellAssignments)) {
                cellsBySlug[key] = State.packs[idx]?.slug || 'classic';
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
                cellsBySlug,
                extrasRef,
                baselineRef,
                customPackData: customPack ? { url: customPack.url, img: customPack.img, extras: { ...customPack.extras } } : null
            };
        }

        function snapshotsEqual(a, b) {
            if (!a || !b || a.baseSlug !== b.baseSlug) return false;
            if ((a.customPackData?.url || '') !== (b.customPackData?.url || '')) return false;
            for (const key of Object.keys(a.cellsBySlug)) {
                if (a.cellsBySlug[key] !== b.cellsBySlug[key]) return false;
            }
            for (const item of Config.ALL_EXTRA_ITEMS) {
                const ea = a.extrasRef[item.file], eb = b.extrasRef[item.file];
                if (ea?.type !== eb?.type || ea?.slug !== eb?.slug || ea?.url !== eb?.url) return false;
            }
            return true;
        }

        function push(onSyncButtons) {
            const snap = capture();
            if (snapshotsEqual(stack[index], snap)) return;
            stack.splice(index + 1);
            stack.push(snap);
            if (stack.length > Config.MAX_HISTORY) stack.shift();
            else index++;
            if (onSyncButtons) onSyncButtons();
        }

        async function restore(snap, onRestored) {
            if (snap.customPackData) {
                const existingIdx = State.packs.findIndex(p => p.slug === Config.CUSTOM_SLUG);
                const restoredPack = {
                    name: 'Custom Tiles',
                    slug: Config.CUSTOM_SLUG,
                    url: snap.customPackData.url,
                    img: snap.customPackData.img,
                    extras: { ...snap.customPackData.extras }
                };
                if (existingIdx >= 0) State.packs[existingIdx] = restoredPack;
                else State.packs.unshift(restoredPack);
            }

            const slugToIdx = new Map(State.packs.map((p, i) => [p.slug, i]));
            State.basePackIndex = slugToIdx.get(snap.baseSlug) ?? 0;

            const neededIndices = new Set([State.basePackIndex]);
            for (const [key, slug] of Object.entries(snap.cellsBySlug)) {
                const idx = slugToIdx.get(slug) ?? State.basePackIndex;
                State.cellAssignments[key] = idx;
                neededIndices.add(idx);
            }

            const urlPromises = [];
            for (const item of Config.ALL_EXTRA_ITEMS) {
                const val = decodeExtraRef(snap.extrasRef[item.file], slugToIdx);
                State.extraAssignments[item.file] = val;
                if (State.isCustomUrlAssignment(val)) urlPromises.push(ImageLoader.loadExternalCORS(val));
            }

            State.customBaselineExtras = {};
            for (const [file, ref] of Object.entries(snap.baselineRef || {})) {
                State.customBaselineExtras[file] = decodeExtraRef(ref, slugToIdx);
            }

            await Promise.all([
                ...Array.from(neededIndices).map(idx => ImageLoader.loadPackImage(State.packs[idx])),
                ...urlPromises
            ]);

            Storage.saveState();
            if (onRestored) onRestored();
        }

        return {
            get canUndo() { return index > 0; },
            get canRedo() { return index < stack.length - 1; },
            push,
            undo(onRestored) { if (index > 0) restore(stack[--index], onRestored); },
            redo(onRestored) { if (index < stack.length - 1) restore(stack[++index], onRestored); }
        };
    })();

    // =========================================================================
    // 9. UI HELPERS & CONSOLIDATED STYLES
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
                    animation: tpMixerSpriteLoop 0.28s steps(4) infinite;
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
                .tp-btn-purple { background-color: #6b46c1; color: #fff; border: none; font-weight: 600; }
                .tp-btn-purple:hover:not(:disabled) { background-color: #7c56d2; }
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
                    font-size: 11px;
                    padding: 3px 8px;
                    border-radius: 4px;
                    font-weight: 600;
                    white-space: nowrap;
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
                backdrop.addEventListener('click', e => { if (e.target === backdrop) close('backdrop'); });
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

        return { injectStyles, el, setSafeBgUrl, createSubDialog, triggerDownloadBlob };
    })();

    // =========================================================================
    // 10. DIALOGS & PICKERS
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
                const cb = el('input', { type: 'checkbox', checked: savedPrefs ? Boolean(savedPrefs[cat.id]) : Boolean(cat.modified) }, {
                    accentColor: '#b83232', cursor: 'pointer'
                });
                const textCol = el('div', {}, {}, [
                    el('div', { text: cat.label }, { fontSize: '13px', fontWeight: '600' }),
                    el('div', { text: cat.desc }, { fontSize: '11px', color: '#888' })
                ]);
                const row = el('label', {}, {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                    backgroundColor: '#181818', border: '1px solid #333', borderRadius: '5px', padding: '8px 10px', cursor: 'pointer'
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
                const count = checkboxes.filter(x => x.cb.checked).length;
                selToggleLink.textContent = count === checkboxes.length ? 'Select None' : 'Select All';
                confirmBtn.disabled = count === 0;
                confirmBtn.textContent = count > 0 ? `Reset Selected (${count})` : 'Reset Selected';
            };

            checkboxes.forEach(({ cb }) => cb.addEventListener('change', syncControls));
            selToggleLink.addEventListener('click', () => {
                const next = !checkboxes.every(x => x.cb.checked);
                checkboxes.forEach(x => { x.cb.checked = next; });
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

        async function gatherExportableEntries() {
            const list = [{
                filename: 'tiles.png',
                sourceName: State.isTilesModified() ? 'Custom Mix' : State.basePack.name,
                modified: State.isTilesModified(),
                getBlob: () => CanvasEngine.canvasToBlob(CanvasEngine.compositeCanvas)
            }];

            for (const item of Config.ALL_EXTRA_ITEMS) {
                const resolved = await ImageLoader.resolveExtraAssignment(item.file);
                const img = resolved.img || await ImageLoader.loadExternalCORS(`/images/${item.file}`);
                if (img) {
                    list.push({
                        filename: item.file,
                        sourceName: resolved.sourceName,
                        modified: State.isExtraModified(item.file),
                        getBlob: () => CanvasEngine.imageToBlob(img)
                    });
                }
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

        function openDownloadDialog(entries) {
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
                title: 'Export Texture Pack Files',
                borderColor: '#3a7bd5',
                width: '440px',
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [selToggleLink, '•', selModLink])
            });

            const listContainer = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '6px', overflowY: 'auto', paddingRight: '4px' });
            const checkboxes = entries.map(entry => {
                const cb = el('input', {
                    type: 'checkbox',
                    checked: hasAnyModified ? entry.modified : (entry.filename === 'tiles.png')
                }, { accentColor: '#3a7bd5', cursor: 'pointer' });

                const row = el('label', {}, {
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
                    backgroundColor: '#181818', border: '1px solid #333', borderRadius: '5px', padding: '7px 10px', cursor: 'pointer'
                }, [
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [
                        cb,
                        el('span', { text: entry.filename }, { fontSize: '13px', fontWeight: '600' })
                    ]),
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px' }, [
                        entry.modified ? el('span', { className: 'tp-badge-mod', text: 'Modified' }) : null,
                        el('span', { text: entry.sourceName }, { color: '#888' })
                    ])
                ]);
                listContainer.appendChild(row);
                return { cb, entry };
            });

            const zipCb = el('input', { type: 'checkbox', checked: true }, { accentColor: '#3a7bd5' });
            const zipRow = el('label', {}, {
                display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', padding: '6px 4px', borderTop: '1px solid #333', userSelect: 'none'
            }, [zipCb, el('span', { text: 'Bundle selected files into a single .zip archive' })]);

            const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
            cancelBtn.addEventListener('click', () => close('cancel'));

            const confirmBtn = el('button', { className: 'tp-btn tp-btn-primary' });
            const syncDialogState = () => {
                const count = checkboxes.filter(x => x.cb.checked).length;
                const multi = count > 1;
                selToggleLink.textContent = count === checkboxes.length && checkboxes.length > 0 ? 'Select None' : 'Select All';
                zipCb.disabled = !multi;
                zipRow.style.opacity = multi ? '1' : '0.45';
                zipRow.style.cursor = multi ? 'pointer' : 'not-allowed';
                confirmBtn.disabled = count === 0;
                if (count === 0) confirmBtn.textContent = 'Select at least 1 file';
                else if (multi && zipCb.checked) confirmBtn.textContent = `Download .zip (${count} files)`;
                else if (count === 1) confirmBtn.textContent = `Download ${checkboxes.find(x => x.cb.checked).entry.filename}`;
                else confirmBtn.textContent = `Download ${count} PNGs`;
            };

            checkboxes.forEach(({ cb }) => cb.addEventListener('change', syncDialogState));
            zipCb.addEventListener('change', syncDialogState);
            selToggleLink.addEventListener('click', () => {
                const next = !checkboxes.every(x => x.cb.checked);
                checkboxes.forEach(x => { x.cb.checked = next; });
                syncDialogState();
            });
            selModLink.addEventListener('click', () => {
                if (!hasAnyModified) return;
                checkboxes.forEach(x => { x.cb.checked = x.entry.modified; });
                syncDialogState();
            });
            confirmBtn.addEventListener('click', async () => {
                const chosen = checkboxes.filter(x => x.cb.checked).map(x => x.entry);
                if (!chosen.length) return;
                await executeDownload(chosen, zipCb.checked && chosen.length > 1, confirmBtn);
                close('done');
            });

            syncDialogState();
            dialog.append(listContainer, zipRow, el('div', {}, { display: 'flex', justifyContent: 'flex-end', gap: '8px' }, [cancelBtn, confirmBtn]));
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

                // Option A: External URL
                const urlInput = el('input', {
                    type: 'text',
                    className: 'tp-input',
                    placeholder: 'https://i.imgur.com/example.png'
                }, { flex: '1', padding: '7px 9px' });

                const loadUrlBtn = el('button', { className: 'tp-btn tp-btn-primary', text: 'Load URL' });
                const handleLoadUrl = async () => {
                    const url = urlInput.value.trim();
                    if (!url) return;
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

                // Option B: Local .png File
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

        function openCustomTilesUrlDialog() {
            return new Promise(resolve => {
                let settled = false;
                const finish = val => {
                    if (settled) return;
                    settled = true;
                    resolve(val);
                };

                const { dialog, close } = createSubDialog({
                    title: 'Custom tiles.png Host URL',
                    borderColor: '#6b46c1',
                    width: '440px',
                    closeOnBackdrop: false,
                    onClose: () => finish(null)
                });

                const desc = el('div', {}, { fontSize: '12px', color: '#bbb', lineHeight: '1.4' }, [
                    'Your ', el('b', { text: 'tiles.png' }),
                    ' has custom swaps and needs a direct image URL (right-click your uploaded image on Imgur → ',
                    el('b', { text: 'Copy image address' }), '):'
                ]);

                const copyBtn = el('button', { className: 'tp-btn', text: 'Copy tiles.png to Clipboard' }, {
                    backgroundColor: '#2d5a27', color: '#fff', border: '1px solid #4c8c44', fontWeight: '600'
                });
                const copyStatus = el('span', {}, { fontSize: '11px', color: '#8ce68c' });

                copyBtn.addEventListener('click', async () => {
                    try {
                        const blob = await CanvasEngine.canvasToBlob(CanvasEngine.compositeCanvas);
                        if (!blob) {
                            copyStatus.textContent = 'Blocked by image host—use Download instead.';
                            copyStatus.style.color = '#f0ad4e';
                            return;
                        }
                        if (navigator.clipboard && window.ClipboardItem) {
                            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                            copyStatus.textContent = 'Copied! Ready to Ctrl+V on Imgur.';
                            copyStatus.style.color = '#8ce68c';
                        } else {
                            copyStatus.textContent = 'Clipboard API unavailable—use Download instead.';
                            copyStatus.style.color = '#f0ad4e';
                        }
                    } catch (_) {
                        copyStatus.textContent = 'Copy failed—use Download instead.';
                        copyStatus.style.color = '#f0ad4e';
                    }
                });

                const urlInput = el('input', {
                    type: 'text',
                    className: 'tp-input',
                    placeholder: 'Paste direct .png URL here -- e.g., https://i.imgur.com/example.png'
                }, { width: '100%', padding: '8px 10px' });

                const hint = el('div', {
                    text: 'Leave blank to temporarily fill with the base pack URL.'
                }, { fontSize: '11px', color: '#888', lineHeight: '1.35' });

                const validateUrlInput = () => {
                    const val = urlInput.value.trim();
                    hint.innerHTML = '';
                    if (!val) {
                        urlInput.style.borderColor = '#555';
                        hint.textContent = 'Leave blank to temporarily fill with the base pack URL.';
                        hint.style.color = '#888';
                    } else if (/imgur\.com\/(a|gallery)\//i.test(val)) {
                        urlInput.style.borderColor = '#d9534f';
                        hint.append('⚠️ That looks like an ', el('b', { text: 'Imgur album/gallery link' }), ', which won\'t load in-game. Right-click the image itself and select ', el('b', { text: 'Copy image address' }), '.');
                        hint.style.color = '#ff8080';
                    } else if (!/^https?:\/\/.+\.(png|jpg|jpeg|webp)(\?.*)?$/i.test(val)) {
                        urlInput.style.borderColor = '#f0ad4e';
                        hint.append('⚠️ URL doesn\'t end in ', el('code', { text: '.png' }), '—make sure this is a direct image link.');
                        hint.style.color = '#f0ad4e';
                    } else {
                        urlInput.style.borderColor = '#5cb85c';
                        hint.textContent = '✓ Direct image URL looks good.';
                        hint.style.color = '#8ce68c';
                    }
                };

                urlInput.addEventListener('input', validateUrlInput);
                urlInput.addEventListener('paste', () => setTimeout(validateUrlInput, 0));

                const cancelBtn = el('button', { className: 'tp-btn', text: 'Cancel' });
                cancelBtn.addEventListener('click', () => close('cancel'));

                const applyBtn = el('button', { className: 'tp-btn tp-btn-purple', text: 'Apply to Form' });
                const submit = () => { finish(urlInput.value); close('submit'); };
                applyBtn.addEventListener('click', submit);
                urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });

                dialog.append(
                    desc,
                    el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [copyBtn, copyStatus]),
                    urlInput,
                    hint,
                    el('div', {}, { display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }, [cancelBtn, applyBtn])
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

            if (data.b === Config.CUSTOM_SLUG && data.u) {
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


        async function openPresetsDialog(onApplied) {
            const closeX = el('button', { text: '✕' }, {
                background: 'transparent', color: '#aaa', border: 'none', fontSize: '15px', cursor: 'pointer'
            });
            const { dialog, close } = createSubDialog({
                title: 'Mix Presets & Share Codes',
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '480px',
                headerRight: closeX
            });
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
                    document.execCommand('copy');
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
            const statusMsg = el('div', {}, { fontSize: '11px', color: '#f28b82', minHeight: '14px' });

            loadCodeBtn.addEventListener('click', async () => {
                loadCodeBtn.disabled = true;
                loadCodeBtn.textContent = 'Loading...';
                const res = await applyMixShareCode(pasteBox.value, onApplied);
                loadCodeBtn.disabled = false;
                loadCodeBtn.textContent = 'Load';
                if (!res.ok) {
                    statusMsg.style.color = '#f28b82';
                    statusMsg.textContent = res.error;
                } else if (res.warnings.length > 0) {
                    statusMsg.style.color = '#ffd700';
                    statusMsg.textContent = res.warnings.join(' ');
                } else {
                    close('loaded');
                }
            });

            const loadSection = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '5px' }, [
                el('span', { text: 'Load Share Code' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
                el('div', {}, { display: 'flex', gap: '6px' }, [pasteBox, loadCodeBtn]),
                statusMsg
            ]);

            const nameInput = el('input', { type: 'text', placeholder: 'Preset name (e.g. Dark Ranked Mix)', className: 'tp-input' }, { flex: '1' });
            const savePresetBtn = el('button', { className: 'tp-btn', text: 'Save Current' });
            const presetListBox = el('div', {}, { display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '170px', overflowY: 'auto' });

            const renderPresetList = () => {
                const list = Storage.getPresets();
                presetListBox.innerHTML = '';
                if (!list.length) {
                    presetListBox.appendChild(el('div', { text: 'No saved presets yet.' }, { fontSize: '11px', color: '#777', fontStyle: 'italic' }));
                    return;
                }
                list.forEach((item, idx) => {
                    const nameSpan = el('span', { text: item.name }, {
                        fontSize: '12px', color: '#eee', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1'
                    });

                    const renameBtn = el('button', { className: 'tp-btn', text: '📝', title: 'Rename preset' }, {
                        padding: '3px 6px', fontSize: '11px', lineHeight: '1'
                    });
                    renameBtn.addEventListener('click', () => {
                        const renameInput = el('input', {
                            type: 'text',
                            className: 'tp-input',
                            value: item.name
                        }, {
                            flex: '1', minWidth: '0', padding: '2px 6px', fontSize: '12px'
                        });

                        let done = false;
                        const commitRename = save => {
                            if (done) return;
                            done = true;
                            const nextName = renameInput.value.trim();
                            if (save && nextName && nextName !== item.name) {
                                const updated = Storage.getPresets();
                                if (updated[idx]) {
                                    updated[idx].name = nextName;
                                    Storage.setPresets(updated);
                                }
                            }
                            renderPresetList();
                        };

                        renameInput.addEventListener('keydown', e => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                commitRename(true);
                            } else if (e.key === 'Escape') {
                                e.preventDefault();
                                commitRename(false);
                            }
                        });
                        renameInput.addEventListener('blur', () => commitRename(true));

                        nameSpan.replaceWith(renameInput);
                        renameBtn.style.display = 'none';
                        renameInput.focus();
                        renameInput.select();
                    });

                    const useBtn = el('button', { className: 'tp-btn tp-btn-green', text: 'Load' }, { padding: '3px 8px', fontSize: '11px' });
                    useBtn.addEventListener('click', async () => {
                        const res = await applyMixShareCode(item.code, onApplied);
                        if (res.ok && !res.warnings.length) close('loaded');
                        else if (!res.ok) { statusMsg.style.color = '#ff8080'; statusMsg.textContent = res.error; }
                        else { statusMsg.style.color = '#ffd700'; statusMsg.textContent = res.warnings.join(' '); }
                    });

                    const cpBtn = el('button', { className: 'tp-btn', text: 'Copy' }, { padding: '3px 7px', fontSize: '11px' });
                    cpBtn.addEventListener('click', async () => {
                        await navigator.clipboard.writeText(item.code);
                        cpBtn.textContent = '✓';
                        setTimeout(() => { cpBtn.textContent = 'Copy'; }, 1200);
                    });

                    const delBtn = el('button', { text: 'X', title: 'Delete preset' }, {
                        background: 'transparent', color: '#888', border: 'none', fontSize: '12px', cursor: 'pointer', padding: '2px 5px'
                    });
                    delBtn.addEventListener('click', () => {
                        const updated = Storage.getPresets();
                        updated.splice(idx, 1);
                        Storage.setPresets(updated);
                        renderPresetList();
                    });

                    presetListBox.appendChild(el('div', {}, {
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px',
                        backgroundColor: '#191919', border: '1px solid #333', borderRadius: '4px', padding: '5px 8px'
                    }, [
                        nameSpan,
                        el('div', {}, { display: 'flex', alignItems: 'center', gap: '4px', flexShrink: '0' }, [renameBtn, useBtn, cpBtn, delBtn])
                    ]));
                });
            };

            savePresetBtn.addEventListener('click', async () => {
                const rawName = nameInput.value.trim() || `${State.basePack.name} Mix`;
                const list = Storage.getPresets();
                const existingIdx = list.findIndex(p => p.name.toLowerCase() === rawName.toLowerCase());
                const code = await ShareCodec.encode();

                if (existingIdx >= 0) {
                    const existingNames = new Set(list.map(p => p.name.toLowerCase()));
                    const choice = await openDuplicatePresetDialog(list[existingIdx].name, existingNames);
                    if (choice.action === 'cancel') return;
                    if (choice.action === 'overwrite') {
                        list[existingIdx] = { name: choice.name, code };
                    } else {
                        list.unshift({ name: choice.name, code });
                    }
                } else {
                    list.unshift({ name: rawName, code });
                }

                Storage.setPresets(list);
                nameInput.value = '';
                renderPresetList();
            });

            renderPresetList();
            dialog.append(
                shareSection,
                loadSection,
                el('div', {}, { display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid #3a3a3a', paddingTop: '10px' }, [
                    el('span', { text: 'Saved Presets' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
                    el('div', {}, { display: 'flex', gap: '6px' }, [nameInput, savePresetBtn]),
                    presetListBox
                ])
            );
        }

        function openCellsPickerSubwindow(selectionId, selectionTitle, targetCells, onSelectCallback) {
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '160px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });

            let observer;
            const { dialog, close } = createSubDialog({
                title: `Select "${selectionTitle}" from pack`,
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '780px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px' }, [searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));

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
        function openExtraPickerSubwindow(pickerTitle, targetItems, isStaticExtra, onSelectCallback) {
            const searchInput = el('input', { type: 'text', className: 'tp-input', placeholder: 'Filter packs...' }, { width: '160px' });
            const closeSub = el('button', { className: 'tp-btn', text: 'Cancel' });

            let observer;
            const { dialog, close } = createSubDialog({
                title: `Select "${pickerTitle}" From Pack`,
                titleColor: '#ffd700',
                borderColor: '#d4af37',
                width: '780px',
                onClose: () => observer?.disconnect(),
                headerRight: el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }, [searchInput, closeSub])
            });
            closeSub.addEventListener('click', () => close('cancel'));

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

            // 1. Default (TagPro Vanilla) card
            const isDefaultSelected = targetItems.every(it => State.extraAssignments[it.file] === null);
            const defaultCard = el('div', { className: `tp-picker-card${isDefaultSelected ? ' is-selected' : ''}` }, {}, [
                el('div', { text: 'No custom file' }, {
                    minHeight: '48px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px dashed #444', borderRadius: '4px', color: '#888', fontSize: '11px', fontStyle: 'italic'
                }),
                el('div', { text: 'Default (TagPro Vanilla)' }, {
                    fontSize: '12px', fontWeight: '600', textAlign: 'center', color: isDefaultSelected ? '#8ce68c' : '#ddd'
                })
            ]);
            defaultCard.addEventListener('click', () => {
                targetItems.forEach(it => { State.extraAssignments[it.file] = null; });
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
                targetItems.forEach(it => { State.extraAssignments[it.file] = imported.url; });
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

                        card.addEventListener('click', () => {
                            targetItems.forEach((it, i) => {
                                if (imgs[i]) State.extraAssignments[it.file] = idx;
                            });
                            onSelectCallback();
                            close('select');
                        });
                        updateFilter();
                    });
                });
            }, { root: grid, rootMargin: '120px' });

            State.packs.forEach((pack, idx) => {
                if (pack.slug === Config.CUSTOM_SLUG) return;
                const isSelected = targetItems.every(it => State.extraAssignments[it.file] === idx);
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
            dialog.append(grid, emptyMsg);
            searchInput.focus();
        }

        return {
            openResetDialog,
            gatherExportableEntries,
            executeDownload,
            openDownloadDialog,
            openCustomTilesUrlDialog,
            openPresetsDialog,
            openCellsPickerSubwindow,
            openExtraPickerSubwindow,
            openCustomAssetImportDialog
        };
    })();

    // =========================================================================
    // 11. MAIN MIXER MODAL & BOOTSTRAP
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
            backgroundColor: '#1e1e1e', border: '2px solid #444', borderRadius: '8px', padding: '16px',
            width: 'fit-content', maxWidth: '96vw', maxHeight: '95vh', overflowY: 'auto',
            boxShadow: '0 10px 30px rgba(0,0,0,0.75)', display: 'flex', flexDirection: 'column', gap: '10px'
        });

        const version = (typeof GM_info !== 'undefined' && GM_info.script?.version) ? GM_info.script.version : '1.1';
        const title = el('div', {}, { display: 'flex', flexDirection: 'column', lineHeight: '1.15', flexShrink: '0' }, [
            el('div', {}, { display: 'flex', alignItems: 'baseline', gap: '5px' }, [
                el('strong', { text: 'Texture Workshop' }, { fontSize: '15px', color: '#fff', whiteSpace: 'nowrap' }),
                el('span', { text: `v${version}` }, { fontSize: '11px', color: '#777' })
            ]),
            el('div', { text: 'by Logicus' }, { fontSize: '11px', color: '#3c6e6b', textAlign: 'right' })
        ]);

        const baseBtnText = el('span', {}, { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
        const baseBtn = el('button', { type: 'button' }, {
            backgroundColor: '#2a2a2a', color: '#fff', border: '1px solid #555', borderRadius: '4px',
            padding: '5px 8px', fontSize: '12px', width: '165px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', textAlign: 'left'
        }, [baseBtnText, el('span', { text: '▾' }, { fontSize: '10px', color: '#bbb', flexShrink: '0' })]);

        const baseMenu = el('div', {}, {
            position: 'absolute', top: 'calc(100% + 4px)', left: '0', minWidth: '235px', maxHeight: '280px',
            overflowY: 'auto', backgroundColor: '#222', border: '1px solid #666', borderRadius: '5px',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.8)', zIndex: '10003', display: 'none', flexDirection: 'column', padding: '4px 0'
        });

        let isBaseMenuOpen = false;
        const setBaseMenuOpen = open => {
            isBaseMenuOpen = open;
            baseMenu.style.display = open ? 'flex' : 'none';
            baseBtn.style.borderColor = open ? '#888' : '#555';
            if (open) baseMenu.querySelector('[data-current="true"]')?.scrollIntoView({ block: 'nearest' });
        };

        async function syncAllUI(pushHistory = false) {
            if (pushHistory) HistoryManager.push();
            Storage.saveState();
            undoBtn.disabled = !HistoryManager.canUndo;
            redoBtn.disabled = !HistoryManager.canRedo;
            syncBaseDropdownOptions();
            refreshBottomBars();
            await CanvasEngine.rebuildComposite();
            await syncUploadStatusPill();
        }

        async function importFromCustomTab() {
            setBaseMenuOpen(false);
            const appRoot = document.querySelector('#root, main') || document.body;
            const importTab = Array.from(appRoot.querySelectorAll('a, button, div, span, li'))
            .filter(node => !node.closest('#tp-mixer-backdrop, #tp-rpg-mixer-btn') && node.textContent.trim() === 'Import Custom')
            .pop();
            if (importTab) {
                importTab.click();
                await new Promise(r => setTimeout(r, 150));
            }

            const knownLabels = new Set(['Tiles', ...Config.ALL_EXTRA_ITEMS.map(it => it.formLabel)]);
            const labelToUrl = {};
            appRoot.querySelectorAll('input[type="text"], input:not([type])').forEach(inp => {
                if (inp.closest('#tp-mixer-backdrop')) return;
                let container = inp.parentElement;
                for (let i = 0; i < 2 && container && container !== appRoot; i++) {
                    const lines = (container.innerText || '').split('\n').map(l => l.trim()).filter(Boolean);
                    const matched = lines.find(l => knownLabels.has(l));
                    if (matched) { labelToUrl[matched] = inp.value.trim(); break; }
                    container = container.parentElement;
                }
            });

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
                let customIdx = State.packs.findIndex(p => p.slug === Config.CUSTOM_SLUG);
                const customPack = { name: 'Custom Tiles', slug: Config.CUSTOM_SLUG, url: tilesUrl, img: customImg, extras: {} };
                if (customIdx >= 0) State.packs[customIdx] = customPack;
                else {
                    State.packs.unshift(customPack);
                    customIdx = 0;
                    for (const k of Object.keys(State.cellAssignments)) State.cellAssignments[k] += 1;
                    for (const k of Object.keys(State.extraAssignments)) {
                        if (typeof State.extraAssignments[k] === 'number') State.extraAssignments[k] += 1;
                    }
                }
                targetBaseIdx = customIdx;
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
            syncAllUI(true);

            if (tilesUrl && !State.isLocalDataUrl(tilesUrl) && State.basePack?.slug === Config.CUSTOM_SLUG) {
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                Storage.saveCachedUrlForHash(hash, tilesUrl);
            }
        }

        async function selectBasePack(nextIdx) {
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
            let customIdx = State.packs.findIndex(p => p.slug === Config.CUSTOM_SLUG);
            const packName = label ? `Custom (${label})` : 'Custom Tiles';
            const customPack = { name: packName, slug: Config.CUSTOM_SLUG, url, img, extras: {} };

            if (customIdx >= 0) {
                State.packs[customIdx] = customPack;
            } else {
                State.packs.unshift(customPack);
                customIdx = 0;
                for (const k of Object.keys(State.cellAssignments)) State.cellAssignments[k] += 1;
                for (const k of Object.keys(State.extraAssignments)) {
                    if (typeof State.extraAssignments[k] === 'number') State.extraAssignments[k] += 1;
                }
            }

            State.basePackIndex = customIdx;
            try { localStorage.removeItem(Config.RESET_PREFS_KEY); } catch (_) {}
            for (let y = 0; y < Config.ROWS; y++) {
                for (let x = 0; x < Config.COLS; x++) State.cellAssignments[`${x},${y}`] = customIdx;
            }
            State.customBaselineExtras = { ...State.extraAssignments };
            syncAllUI(true);
            if (url && !State.isLocalDataUrl(url)) {
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                Storage.saveCachedUrlForHash(hash, url);
            }
        }

        function syncBaseDropdownOptions() {
            baseBtnText.textContent = State.basePack?.name || '';
            baseMenu.innerHTML = '';

            const importOpt = el('div', { text: '[Load from Profile]' }, {
                padding: '6px 10px', fontSize: '12px', fontWeight: '600', color: '#8ecae6',
                cursor: 'pointer', userSelect: 'none'
            });
            importOpt.addEventListener('mouseenter', () => { importOpt.style.backgroundColor = '#2c3540'; });
            importOpt.addEventListener('mouseleave', () => { importOpt.style.backgroundColor = 'transparent'; });
            importOpt.addEventListener('click', e => { e.stopPropagation(); importFromCustomTab(); });
            baseMenu.appendChild(importOpt);

            const customAssetOpt = el('div', { text: '[Load Custom tiles.png (URL or File)...]' }, {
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
            baseMenu.appendChild(customAssetOpt);

            State.packs.forEach((p, idx) => {
                const isCurrent = idx === State.basePackIndex;
                const opt = el('div', {
                    text: isCurrent ? `${p.name} (Current)` : p.name,
                    'data-current': String(isCurrent)
                }, {
                    padding: '6px 10px', fontSize: '12px', color: isCurrent ? '#777' : '#eee',
                    backgroundColor: isCurrent ? '#1b1b1b' : 'transparent', cursor: isCurrent ? 'default' : 'pointer', userSelect: 'none'
                });
                if (!isCurrent) {
                    opt.addEventListener('mouseenter', () => { opt.style.backgroundColor = '#333'; });
                    opt.addEventListener('mouseleave', () => { opt.style.backgroundColor = 'transparent'; });
                    opt.addEventListener('click', e => { e.stopPropagation(); selectBasePack(idx); });
                }
                baseMenu.appendChild(opt);
            });
        }

        baseBtn.addEventListener('click', e => { e.stopPropagation(); setBaseMenuOpen(!isBaseMenuOpen); });
        const onDocClickCloseBase = e => { if (isBaseMenuOpen && !baseDropdownWrap.contains(e.target)) setBaseMenuOpen(false); };
        const onWinBlurCloseBase = () => { if (isBaseMenuOpen) setBaseMenuOpen(false); };
        document.addEventListener('click', onDocClickCloseBase);
        window.addEventListener('blur', onWinBlurCloseBase);

        const baseDropdownWrap = el('div', {}, { position: 'relative', display: 'inline-block' }, [baseBtn, baseMenu]);
        const baseWrapper = el('div', {}, { display: 'flex', alignItems: 'center', gap: '5px' }, [
            el('span', { text: 'Base:' }, { fontSize: '12px', fontWeight: '600', color: '#bbb' }),
            baseDropdownWrap
        ]);
        syncBaseDropdownOptions();

        const resetBtn = el('button', {
            className: 'tp-btn tp-btn-danger',
            text: 'Reset...',
            title: 'Choose which categories to reset back to the current Base pack'
        });
        const undoBtn = el('button', { className: 'tp-btn', text: '↶', title: 'Undo (Ctrl+Z)' }, { padding: '5px 9px', fontSize: '13px', fontWeight: '700', lineHeight: '1' });
        const redoBtn = el('button', { className: 'tp-btn', text: '↷', title: 'Redo (Ctrl+Y / Ctrl+Shift+Z)' }, { padding: '5px 9px', fontSize: '13px', fontWeight: '700', lineHeight: '1' });
        const presetsBtn = el('button', { className: 'tp-btn', text: 'Presets...', title: 'Save, load, or share mix codes' });
        const downloadBtn = el('button', {
            className: 'tp-btn tp-btn-primary',
            text: 'Download...',
            title: 'Click to choose files to export • Shift + Click to immediately download full pack as .zip'
        }, { marginLeft: 'auto' });
        const uploadStatusPill = el('span', { className: 'tp-status-pill tp-status-ready' });
        let matchedTilesUrl = null;
        let hashCheckSeq = 0;

        async function syncUploadStatusPill() {
            const seq = ++hashCheckSeq;
            const tilesIsLocal = State.basePack?.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(State.basePack.url);
            const tilesNeedCheck = State.isTilesModified() || tilesIsLocal;
            const localExtras = State.getModifiedLocalExtras();

            matchedTilesUrl = null;
            if (tilesNeedCheck) {
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                if (seq !== hashCheckSeq) return;
                matchedTilesUrl = Storage.getCachedUrlForHash(hash);
                if (matchedTilesUrl) {
                    await Storage.upgradeMatchingPresetWithUrl(matchedTilesUrl);
                }
            }

            if (localExtras.length > 0) {
                uploadStatusPill.className = 'tp-status-pill tp-status-upload';
                uploadStatusPill.textContent = `⚠ ${localExtras.length} local extra(s) need upload`;
                uploadStatusPill.title = 'One or more extra files (portals, boosts, splats, gravity well) use local files and need a hosted URL.';
                return;
            }

            if (tilesNeedCheck && !matchedTilesUrl) {
                uploadStatusPill.className = 'tp-status-pill tp-status-upload';
                uploadStatusPill.textContent = '⚠ tiles.png needs upload';
                uploadStatusPill.title = 'tiles.png has custom edits and must be uploaded (e.g., to Imgur) when applying to Profile.';
                return;
            }

            uploadStatusPill.className = 'tp-status-pill tp-status-ready';
            uploadStatusPill.textContent = '✓ No upload needed';
            uploadStatusPill.title = matchedTilesUrl
                ? `Hosted URL linked (${matchedTilesUrl})—Apply to Profile works in 1 click.`
                : 'All active files already have direct URLs—Apply to Profile works in 1 click.';
        }

        const applyImportBtn = el('button', { className: 'tp-btn tp-btn-purple', text: 'Apply to Profile' });
        const closeBtn = el('button', { className: 'tp-btn', text: '✕' }, { padding: '4px 9px', fontWeight: 'bold' });

        function syncResetButtonState() {
            resetBtn.disabled = !State.isAnythingModified();
        }
        function syncUndoRedoButtons() {
            undoBtn.disabled = !HistoryManager.canUndo;
            redoBtn.disabled = !HistoryManager.canRedo;
        }

        resetBtn.addEventListener('click', () => {
            if (State.isAnythingModified()) Dialogs.openResetDialog(() => syncAllUI(true));
        });
        undoBtn.addEventListener('click', () => HistoryManager.undo(() => syncAllUI(false)));
        redoBtn.addEventListener('click', () => HistoryManager.redo(() => syncAllUI(false)));
        presetsBtn.addEventListener('click', () => Dialogs.openPresetsDialog(() => syncAllUI(true)));
        downloadBtn.addEventListener('click', async e => {
            const entries = await Dialogs.gatherExportableEntries();
            if (e.shiftKey) await Dialogs.executeDownload(entries, true, downloadBtn);
            else Dialogs.openDownloadDialog(entries);
        });

        const mainCanvas = el('canvas', { width: Config.COLS * Config.TILE_SIZE, height: Config.ROWS * Config.TILE_SIZE }, {
            display: 'block', width: '100%', height: 'auto', imageRendering: 'pixelated'
        });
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
            const [col, row] = State.hoveredCell;
            const group = cellToGroup.get(`${col},${row}`);
            if (!group) return null;

            if (State.isShiftHeld) {
                const name = Config.SINGLE_TILE_NAMES[`${col},${row}`]
                || (col < 12 ? `Wall Tile (Row ${row + 1}, Col ${col + 1})` : `Tile (Row ${row + 1}, Col ${col + 1})`);
                return { id: `single_${col}_${row}`, title: name, cells: [[col, row]], isSingle: true };
            }
            return { id: group.id, title: group.name, cells: group.cells, isSingle: false };
        }

        function redrawMainCanvas() {
            const ctx = mainCanvas.getContext('2d');
            ctx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.lineWidth = 1;
            for (let x = 0; x <= Config.COLS; x++) {
                ctx.beginPath(); ctx.moveTo(x * Config.TILE_SIZE, 0); ctx.lineTo(x * Config.TILE_SIZE, mainCanvas.height); ctx.stroke();
            }
            for (let y = 0; y <= Config.ROWS; y++) {
                ctx.beginPath(); ctx.moveTo(0, y * Config.TILE_SIZE); ctx.lineTo(mainCanvas.width, y * Config.TILE_SIZE); ctx.stroke();
            }

            ctx.drawImage(CanvasEngine.compositeCanvas, 0, 0);

            const active = getActiveSelection();
            if (active) {
                ctx.fillStyle = active.isSingle ? 'rgba(92, 184, 92, 0.25)' : 'rgba(212, 175, 55, 0.22)';
                active.cells.forEach(([x, y]) => ctx.fillRect(x * Config.TILE_SIZE, y * Config.TILE_SIZE, Config.TILE_SIZE, Config.TILE_SIZE));
                ctx.strokeStyle = active.isSingle ? '#7ee87e' : '#ffd700';
                ctx.lineWidth = 2;
                CanvasEngine.strokePerimeter(ctx, active.cells);
            }
        }

        function updateTooltipContent() {
            const active = getActiveSelection();
            if (!active) {
                tooltip.style.display = 'none';
                tooltip.style.left = '-9999px';
                return;
            }

            const uniquePacks = new Set(active.cells.map(([x, y]) => State.packs[State.cellAssignments[`${x},${y}`]].name));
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
                const resolved = await ImageLoader.resolveExtraAssignment(item.file);
                tooltip.style.borderColor = '#7ee87e';
                tooltip.append(
                    el('div', { text: `${item.label} (${item.file})` }, { fontWeight: '700', color: '#7ee87e', fontSize: '13px', textAlign: 'center' }),
                    el('div', { text: `Source: ${resolved.sourceName}` }, { fontSize: '11px', color: resolved.img ? '#bbb' : '#999', textAlign: 'center' })
                );
                if (resolved.img) {
                    const active = el('div', { className: 'tp-mixer-anim-active' }, { width: '72px', height: '72px' });
                    const inactive = el('div', { className: 'tp-mixer-anim-inactive' }, { width: '72px', height: '72px' });
                    setSafeBgUrl(active, resolved.url);
                    setSafeBgUrl(inactive, resolved.url);
                    tooltip.appendChild(el('div', {}, { display: 'flex', gap: '6px', background: '#1e1e1e', border: '1px solid #444', padding: '4px' }, [active, inactive]));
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
            tooltip.style.display = 'flex';
        }

        function refreshAnimHighlights() {
            document.querySelectorAll('.tp-anim-group-box').forEach(box => {
                const isHovered = State.hoveredAnimInfo && State.hoveredAnimInfo.group.id === box.dataset.groupId && !State.isShiftHeld;
                box.style.borderColor = isHovered ? '#ffd700' : '#444';
                box.style.backgroundColor = isHovered ? '#232015' : '#141414';
            });
            document.querySelectorAll('.tp-anim-item-box').forEach(itemBox => {
                const isHovered = State.hoveredAnimInfo && State.hoveredAnimInfo.item.file === itemBox.dataset.file && State.isShiftHeld;
                itemBox.style.borderColor = isHovered ? '#7ee87e' : '#333';
                itemBox.style.backgroundColor = isHovered ? '#1a2a1a' : '#101010';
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

                await onDropSuccess(res);
            });
        }

        function refreshBottomBars() {
            animBar.innerHTML = '';

            Config.ANIMATED_GROUPS.forEach(group => {
                const isAllDefault = group.items.every(item => State.extraAssignments[item.file] === null);
                const groupBox = el('div', { className: 'tp-anim-group-box', 'data-group-id': group.id });

                const getHoveredItem = e => {
                    const hoveredCard = e.target.closest('.tp-anim-item-box');
                    if (hoveredCard) {
                        return group.items.find(it => it.file === hoveredCard.dataset.file) || group.items[0];
                    }
                    return group.items[0];
                };

                groupBox.addEventListener('mousemove', e => {
                    const targetItem = getHoveredItem(e);
                    const changed = !State.hoveredAnimInfo
                    || State.hoveredAnimInfo.group.id !== group.id
                    || State.hoveredAnimInfo.item.file !== targetItem.file
                    || e.shiftKey !== State.isShiftHeld;

                    State.isShiftHeld = e.shiftKey;
                    State.hoveredAnimInfo = { group, item: targetItem };

                    if (changed) {
                        refreshAnimHighlights();
                        updateAnimTooltipContent();
                    }
                    positionTooltip(e);
                });

                groupBox.addEventListener('mouseleave', () => {
                    State.hoveredAnimInfo = null;
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    refreshAnimHighlights();
                });

                groupBox.addEventListener('click', e => {
                    e.stopPropagation();
                    State.isShiftHeld = e.shiftKey;
                    const targetItem = getHoveredItem(e);
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    const targets = State.isShiftHeld ? [targetItem] : group.items;
                    const label = State.isShiftHeld ? targetItem.label : group.name;
                    Dialogs.openExtraPickerSubwindow(label, targets, false, () => syncAllUI(true));
                });

                if (isAllDefault) {
                    Object.assign(groupBox.style, {
                        backgroundColor: '#141414', border: '2px solid #444', borderRadius: '6px',
                        padding: '6px 10px', minHeight: '46px', display: 'flex', alignItems: 'center',
                        justifyContent: 'space-between', gap: '10px', cursor: 'pointer'
                    });

                    attachFileDropZone(groupBox, group.items.map(it => it.file), async res => {
                        group.items.forEach(it => { State.extraAssignments[it.file] = res.dataUrl; });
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

                const slotBox = el('div', {}, {
                    backgroundColor: '#141414', border: '2px solid #444', borderRadius: '6px',
                    padding: '6px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', cursor: 'pointer'
                }, [
                    el('div', {}, {}, [el('div', { text: item.label }, { fontSize: '12px', fontWeight: '600', color: '#ddd' })]),
                    thumbHolder
                ]);

                slotBox.addEventListener('mouseenter', async e => {
                    slotBox.style.borderColor = '#ffd700';
                    slotBox.style.backgroundColor = '#232015';
                    tooltip.style.borderColor = '#d4af37';
                    tooltip.innerHTML = '';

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
                    tooltip.style.display = 'flex';
                    positionTooltip(e);
                });

                slotBox.addEventListener('mousemove', positionTooltip);
                slotBox.addEventListener('mouseleave', () => {
                    slotBox.style.borderColor = '#444';
                    slotBox.style.backgroundColor = '#141414';
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                });
                slotBox.addEventListener('click', () => {
                    tooltip.style.display = 'none';
                    tooltip.style.left = '-9999px';
                    Dialogs.openExtraPickerSubwindow(item.label, [item], true, () => syncAllUI(true));
                });
                attachFileDropZone(slotBox, [item.file], async res => {
                    State.extraAssignments[item.file] = res.dataUrl;
                    syncAllUI(true);
                });

                staticExtrasBar.appendChild(slotBox);
            });
        }

        async function applyToImportCustomTab() {
            const basePack = State.basePack;
            const tilesIsLocal = basePack.slug === Config.CUSTOM_SLUG && State.isLocalDataUrl(basePack.url);
            const tilesNeedUpload = State.isTilesModified() || tilesIsLocal;
            let tilesUrl = (basePack.slug === Config.CUSTOM_SLUG && !tilesIsLocal)
            ? basePack.url
            : `/textures/${basePack.slug === Config.CUSTOM_SLUG ? 'classic' : basePack.slug}/tiles.png`;

            if (tilesNeedUpload) {
                const hash = await Storage.computeCanvasHash(CanvasEngine.compositeCanvas);
                const cachedUrl = Storage.getCachedUrlForHash(hash);

                if (cachedUrl) {
                    tilesUrl = cachedUrl;
                } else {
                    const customUrl = await Dialogs.openCustomTilesUrlDialog();
                    if (customUrl === null) return;
                    if (customUrl.trim()) {
                        tilesUrl = customUrl.trim();
                        Storage.saveCachedUrlForHash(hash, tilesUrl);
                        const loadedImg = await ImageLoader.loadExternalCORS(tilesUrl);
                        if (loadedImg) {
                            await applyCustomTilesAsset({ url: tilesUrl, img: loadedImg, label: 'Hosted' });
                        }
                    }
                }
            }

            const fieldValues = { 'Tiles': tilesUrl };
            for (const item of Config.ALL_EXTRA_ITEMS) {
                const val = State.extraAssignments[item.file] ?? null;
                if (val === null || State.isLocalDataUrl(val)) {
                    fieldValues[item.formLabel] = '';
                } else if (State.isCustomUrlAssignment(val)) {
                    fieldValues[item.formLabel] = val;
                } else {
                    const img = await ImageLoader.loadExtraImage(State.packs[val], item.file);
                    fieldValues[item.formLabel] = img
                        ? (img.src.startsWith(window.location.origin) ? new URL(img.src).pathname : img.src)
                    : '';
                }
            }

            const appRoot = document.querySelector('#root, main') || document.body;
            const importTab = Array.from(appRoot.querySelectorAll('a, button, div, span, li'))
            .filter(node => !node.closest('#tp-mixer-backdrop, #tp-rpg-mixer-btn') && node.textContent.trim() === 'Import Custom')
            .pop();
            if (importTab) importTab.click();

            await new Promise(r => setTimeout(r, 150));

            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
            appRoot.querySelectorAll('input[type="text"], input:not([type])').forEach(inp => {
                if (inp.closest('#tp-mixer-backdrop')) return;
                let container = inp.parentElement;
                for (let i = 0; i < 2 && container && container !== appRoot; i++) {
                    const lines = (container.innerText || '').split('\n').map(l => l.trim()).filter(Boolean);
                    const matched = lines.find(l => fieldValues[l] !== undefined);
                    if (matched) {
                        nativeSetter.call(inp, fieldValues[matched]);
                        inp.dispatchEvent(new Event('input', { bubbles: true }));
                        inp.dispatchEvent(new Event('change', { bubbles: true }));
                        break;
                    }
                    container = container.parentElement;
                }
            });
            await new Promise(r => setTimeout(r, 80));

            const submitBtn = Array.from(appRoot.querySelectorAll('button, input[type="submit"], a'))
            .find(el => !el.closest('#tp-mixer-backdrop') && el.textContent.trim().toUpperCase() === 'IMPORT TEXTURES');
            if (submitBtn && !submitBtn.disabled) {
                submitBtn.click();
            }

            cleanupModal();
        }

        applyImportBtn.addEventListener('click', applyToImportCustomTab);

        const onKeyChange = e => {
            if (e.shiftKey !== State.isShiftHeld) {
                State.isShiftHeld = e.shiftKey;
                if (State.hoveredCell) {
                    redrawMainCanvas();
                    updateTooltipContent();
                    tooltip.style.visibility = 'visible';
                }
                if (State.hoveredAnimInfo) {
                    refreshAnimHighlights();
                    updateAnimTooltipContent();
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
                } else {
                    cleanupModal();
                }
                return;
            }
            if (e.type === 'keydown' && (e.ctrlKey || e.metaKey)) {
                const tag = document.activeElement?.tagName;
                if (tag === 'INPUT' || tag === 'TEXTAREA') return;

                const key = e.key.toLowerCase();
                if (key === 'z' && !e.shiftKey) {
                    e.preventDefault();
                    HistoryManager.undo(() => syncAllUI(false));
                } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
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

            const changed = !State.hoveredCell || State.hoveredCell[0] !== col || State.hoveredCell[1] !== row;
            State.hoveredCell = (col >= 0 && col < Config.COLS && row >= 0 && row < Config.ROWS) ? [col, row] : null;

            if (changed) {
                redrawMainCanvas();
                updateTooltipContent();
            }
            if (State.hoveredCell) positionTooltip(e);
        });

        mainCanvas.addEventListener('mouseleave', () => {
            State.hoveredCell = null;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            redrawMainCanvas();
        });

        mainCanvas.addEventListener('click', e => {
            State.isShiftHeld = e.shiftKey;
            const active = getActiveSelection();
            if (!active) return;
            tooltip.style.display = 'none';
            tooltip.style.left = '-9999px';
            Dialogs.openCellsPickerSubwindow(active.id, active.title, active.cells, () => syncAllUI(true));
        });

        function cleanupModal() {
            window.removeEventListener('keydown', onKeyChange);
            window.removeEventListener('keyup', onKeyChange);
            document.removeEventListener('click', onDocClickCloseBase);
            window.removeEventListener('blur', onWinBlurCloseBase);
            tooltip.remove();
            backdrop.remove();
        }

        closeBtn.addEventListener('click', cleanupModal);
        backdrop.addEventListener('click', e => { if (e.target === backdrop) cleanupModal(); });
        backdrop.addEventListener('dragover', e => e.preventDefault());
        backdrop.addEventListener('drop', e => e.preventDefault());

        const topBarWidth = `${Config.COLS * Config.TILE_SIZE}px`;
        const centerControls = el('div', {}, { display: 'flex', alignItems: 'center', gap: '8px', margin: '0 auto' }, [baseWrapper, presetsBtn]);
        const headerTopRow = el('div', {}, { display: 'flex', alignItems: 'center', width: '100%' }, [title, centerControls, closeBtn]);
        const controls = el('div', {}, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', width: '100%' }, [
            resetBtn, undoBtn, redoBtn, downloadBtn, uploadStatusPill, applyImportBtn
        ]);
        const topBar = el('div', {}, {
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px',
            width: topBarWidth, maxWidth: '100%', borderBottom: '1px solid #333', paddingBottom: '10px'
        }, [headerTopRow, controls]);

        const footerLegend = el('div', {}, {
            display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '18px', fontSize: '11px',
            color: '#999', borderTop: '1px solid #333', paddingTop: '8px', width: topBarWidth, maxWidth: '100%'
        }, [
            el('span', {}, {}, [el('b', { text: 'Click:' }, { color: '#ffd700' }), ' Swap Group']),
            el('span', {}, {}, [el('b', { text: 'Shift + Click:' }, { color: '#7ee87e' }), ' Swap Single Tile']),
            el('span', {}, {}, [el('b', { text: 'Shift + Download:' }, { color: '#7ab8ff' }), ' Instant Full .zip'])
        ]);

        modal.append(topBar, canvasWrap, animBar, staticExtrasBar, footerLegend);
        backdrop.appendChild(modal);
        document.body.appendChild(backdrop);

        syncAllUI(true);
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
