# TagPro Texture Workshop

An in-browser custom texture pack builder for **[TagPro](https://tagpro.koalabeast.com)**. No Photoshop or image editors required. Mix and match texture tiles from any pack on the TagPro Texture Packs page, recolor or tint any tile or sprite non-destructively, preview your pack on a live animated mini-arena, save presets, share compact mix codes, and apply or export your pack in seconds.

## Installation (1-Click)

1. Install the **[Tampermonkey](https://tampermonkey.net)** browser extension (available for Chrome, Firefox, Edge, and Brave).
2. **[Click here to install TagPro Texture Workshop](https://raw.githubusercontent.com/xLogicusx/tagpro-texture-workshop/main/tagpro-texture-workshop.user.js)** (Tampermonkey will automatically open an installation prompt. Click **Install**).
3. Go to **[https://koalabeast.com](https://tagpro.koalabeast.com/textures/)** and click the green **Texture Workshop** button in the top-right corner.

*(Tampermonkey will automatically check for and install future updates whenever new versions are released.)*

## Features & How to Use

* **Pick a Base Pack:** Choose any built-in pack from the **Base** dropdown, select **`[Load from Profile]`** to pull in your active custom pack from TagPro, or pick **`[Load Custom tiles.png (URL or File)...]`** to import an external image link or local `.png` file.
* **Swap Groups (`Click`):** Click any tile group on the main grid (Walls, Balls, Flags, Gates, Power-Ups, Floor Tiles, etc.) or any animated/static extra below (Portals, Boosts, Splats, Gravity Well) to swap it with another pack or pick **Custom URL / File...** inside any picker.
* **Swap Individual Tiles / Frames (`Shift + Click`):** Hold **Shift** and click any single tile on the grid or an individual portal/boost color to mix and match granular pieces.
* **Non-Destructive Recolor, Tint & Circle Mask (`🎨 Recolor` or `Alt + Click`):**
  * Adjust **Hue, Saturation, Brightness, Contrast**, and **Colorize / Tint** live on any tile group, single tile, portal, boost, splat, or vortex, including independent **Active (frames 1–4)** vs. **Cooldown (frame 5)** frame editing for portals and boosts.
  * Enable **Circle Mask** (`14px–20px`, with collision-safe `19px+` bounds enforced on Balls & Mars Ball) to punch square tile backgrounds into clean, feathered circles.
  * Every edit remembers its original source and slider values so you can re-open and tweak sliders later without quality loss (right-click or double-click any slider to reset it).
* **Live Animated Map Preview (`Preview`):** Toggle **Preview** in the top bar to test your custom pack on a live mini-arena with animated portals/boosts, splats, gates, power-ups, **Clean vs. Cluttered** mode (to inspect every tile type, including unused tiles), and **draggable balls** with live speed trails and chain collisions. Click or right-click directly on objects in the preview to swap or recolor them.
* **Drag & Drop `.png` Files:** Drag a local `.png` file directly onto the main `tiles.png` grid (`640×440`) or onto any Portal/Boost (`200×40`), Splat (`840×240`), or Gravity Well (`40×40`) slot to drop it straight in.
* **Undo / Redo:** Use the **↶ / ↷** buttons or **`Ctrl + Z` / `Ctrl + Y`** (`Cmd + Z` / `Cmd + Shift + Z` on Mac) at any time.

## Applying & Exporting Your Pack

A status pill next to **Apply →** tells you whether your mix needs an image upload:

* **`✓ No upload needed`:** Every active file uses a direct URL (for example, swapping portals, boosts, or splats between stock packs, or using an already-uploaded custom `tiles.png`). Clicking **Apply →** populates TagPro's form in **1 click** (`Shift + Click` **Apply →** or right-click the main grid anytime to open **Apply / Export...**).
* **`⚠ Needs upload`:** You blended tiles inside `tiles.png`, recolored assets, or loaded a local file from your computer. Clicking **Apply / Export...** opens a unified dialog with one-click PNG **Copy** buttons (`Ctrl + V` directly onto [Imgur](https://imgur.com)), Imgur URL inputs, `.zip` export, and **Apply to Profile →** all on one screen.

## Presets & Share Codes (`TPB2:`)

* Click **Presets...** to save named mixes locally in your browser, overwrite or rename existing presets, drag to reorder them, or copy a compact **`TPB2:`** share code that preserves all your tile swaps, recolors, and Circle Masks when shared with others.

## License

MIT - created by **Logicus**.
