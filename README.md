# TagPro Texture Workshop

An in-browser custom texture pack builder for [**TagPro**](https://tagpro.koalabeast.com). No image editors required. Mix and match texture tiles from any pack on the TagPro Texture Packs page or other source files, clone pieces across packs or presets, recolor or tint any tile or sprite non-destructively, preview your pack on a live animated mini-arena, organize presets into groups, share compact mix links, and auto-host & apply your pack in 1 click.

# Installation (1-Click)

1. Install the [**Tampermonkey**](https://tampermonkey.net) browser extension (available for Chrome, Firefox, Edge, and Brave).
2. [**Click here to install TagPro Texture Workshop**](https://raw.githubusercontent.com/xLogicusx/tagpro-texture-workshop/main/tagpro-texture-workshop.user.js) (Tampermonkey will automatically open an installation prompt. Click **Install**).
3. Go to [**https://tagpro.koalabeast.com**](https://tagpro.koalabeast.com/textures/) and click the green **Texture Workshop** button in the top-right corner.

*(Tampermonkey will automatically check for and install future updates whenever new versions are released.)*

# Features & How to Use

* **Instant Pack Switching & Permissions**: Beyond building packs from scratch, **1-Click Apply** makes Texture Workshop an instant pack-switcher between games. Just choose one of your saved presets from the drop-down on the TagPro site at any time, even while waiting for a game.
* Additionally, whichever pack you have pulled up in the Workshop (whether from clicking someone's linked pack URL or just from editing a pack yourself) will instantly become the pack loaded on your profile when you hit **Apply →**, and you're ready to queue right back into a match with all of your custom tiles, portals, boosts, and splats ready to go.
* **Why Tampermonkey might ask for** [`catbox.moe`](http://catbox.moe) **permission:** When you apply, save, or share a mix containing recolored sprites or local `.png` files, the script uses `GM_xmlhttpRequest` to automatically upload only those modified PNGs to [Catbox.moe](https://catbox.moe/) and caches their links locally so future switches are instantaneous.
* **Privacy & Manual Fallback:** Nothing is ever uploaded until you click **☁ Apply**, **Save Current**, or copy a share code/link. If you prefer not to grant `catbox.moe` access, every feature still works manually via **Apply / Export...** (one-click PNG clipboard copy, custom URL inputs, and `.png` / `.zip` downloads).
* **Pick or Browse a Base Pack:** Choose any built-in pack from the **Base** dropdown (or click `▦` to browse visual mini-previews of every pack), select `[Load from Profile]` to pull in your active custom pack from TagPro, or pick `[Load Custom tiles.png (URL or File)...]` to import an external image link or local `.png` file.
* **Swap Groups (**`Click`**):** Click any tile group on the main grid (Walls, Balls, Flags, Gates, Power-Ups, Floor Tiles, etc.) or any animated/static extra below (Portals, Boosts, Splats, Gravity Well) to swap it with another pack or pick **Custom URL / File...** inside any picker.
* **Swap Individual Tiles / Halves (**`Shift + Click`**):** Hold **Shift** and click any single tile on the grid, an individual portal/boost color, a specific Active vs. Cooldown animation frame, or **Red Splats** (top half) vs. **Blue Splats** (bottom half) independently.
* **Clone Mode (**`[C]` **or** `Alt + Click/Drag`**):**
   * Click the green **Clone** button (or press `C`) to pick any texture pack or saved preset as a live reference tray alongside the workshop.
   * **Click or drag** across the grid to stamp individual tiles onto your mix, or `Shift + Click` to stamp entire groups (Walls, Flags, Floor Tiles, Portals, Boosts, or Red/Blue Splat halves).
   * Use `Alt + Click/Drag` anytime to quick-clone from your last-selected source without re-opening the tray, or `Shift + C` / **Right-Click** the Clone button to resume your last source.
* **Recolor, Tint & Circle Mask (**`[R]` **or** `Right-Click`**):**
   * Right-click any tile, group, portal, boost, splat, or vortex (or press `R` to arm the Recolor brush) to open the live recolor console.
   * Adjust **Hue, Saturation, Brightness, Contrast**, and **Colorize / Tint,** including independent **Active (frames 1-4)** vs. **Cooldown (frame 5)** frame editing for portals/boosts, **Regular vs. Taken** flags, and **Red vs. Blue** splats.
   * Enable **Circle Mask** (`14px-20px`, with collision-safe `19px+` bounds enforced on Balls & Mars Ball) to punch square tile backgrounds into clean, feathered circles, in case you don't want to copy the extra boxes some packs include around portals and other round elements.
   * If a group already contains mixed individual edits, use the **Keeping edits / Mixed edits** dropdown to protect specific items while recoloring the rest.
* **Inspect Loupe (**`[I]`**):** Toggle **Inspect** (`I`) to magnify any tile, group, or extra on hover (scroll wheel to zoom; `Shift + Scroll` for fast zoom) and compare **CURRENT → CLONE** side-by-side while cloning. Active Recolor edits also display a live **BEFORE → AFTER** comparison automatically.
* **Live Animated Map Preview (**`Preview`**):** Toggle **Preview** in the top bar (or drag the side grip tab) to see your pack on a live mini-arena with animated portals/boosts, splats, gates, power-ups, **Clean vs. Cluttered** mode (right-click **Preview** as a shortcut), and **draggable balls** with live speed trails and wall/ball collisions. Click, clone, or right-click directly on objects in the preview to edit them.
* **Drag & Drop** `.png` **Files:** Drag a local `.png` file directly onto the main `tiles.png` grid (`640×440`) or onto any Portal/Boost (`200×40`), Splat (`840×240`), or Gravity Well (`40×40`) slot to drop it straight in.
* **Undo / Redo:** Use the **↶ / ↷** buttons or `Ctrl + Z` **/** `Ctrl + Y` (`Cmd + Z` / `Cmd + Shift + Z` on Mac) at any time.

# Applying & Exporting Your Pack

* Handling the actual image files is all done automatically by the Workshop when you save your mix as a preset or apply it to your profile. Purely for informational purposes, there's an LCD read-out in the top-right corner which tells you if you've made an edit which hasn't yet been uploaded. This shouldn't be an issue, except it means it's not yet usable in-game.
* All you have to do is save your mix as a preset or click Apply, and URLs will be created and stored. To export, just shift-click, alt-click, or right-click the Apply button and it will let you toggle which files to download and easily copy links for each one.

# Presets & Shareable Links (TPB3:)

* Click **Presets...** to save named mixes locally in your browser (auto-hosting any modified textures so saved presets apply instantaneously later).
* Organize presets into collapsible **Groups** (such as `★ Favorites` and `General`), pin up to 6 quick-sort **Pins** along the top bar for drag-and-drop sorting, rename presets/groups inline, or enter **Clone Mode** directly from any saved preset.
* Copy either a compact `TPB3:` share code (`📋`) or a direct clickable `#tpw=TPB3:...` **URL** (`🔗`) that automatically opens Texture Workshop and loads your mix (including its embedded preset name) for anyone with the script installed.
