# TagPro Texture Workshop

An in-browser custom texture pack builder for **[TagPro](https://tagpro.koalabeast.com/)**. No Photoshop or image editors required. Mix and match texture tiles from any pack on the TagPro Texture Packs page, drop in your own custom `.png` files or image URLs, save presets, share compact mix codes, and apply or export your pack in seconds.

## Installation (1-Click)

1. Install the **[Tampermonkey](https://tampermonkey.net)** browser extension (available for Chrome, Firefox, Edge, and Brave).
2. **[Click here to install TagPro Texture Workshop](https://raw.githubusercontent.com/xLogicusx/tagpro-texture-workshop/main/tagpro-texture-workshop.user.js)** (Tampermonkey will automatically open an installation prompt. Click **Install**).
3. Go to **[https://koalabeast.com](https://tagpro.koalabeast.com/textures/)** and click the green **Texture Workshop** button in the top-right corner.
   
*(Tampermonkey will automatically check for and install future updates whenever new versions are released.)*

## How to Use

* **Pick a Base Pack:** Choose any built-in pack from the **Base** dropdown, select **`[Load from Profile]`** to pull in an existing custom pack from your TagPro profile, or pick **`[Load Custom tiles.png (URL or File)...]`** to import an external image link or local `.png` file.
* **Swap Groups (`Click`):** Click any tile group on the main grid (Walls, Balls, Flags, Gates, Power-Ups, Floor Tiles, etc.) or any animated/static extra below (Portals, Boosts, Splats, Gravity Well) to swap it with another pack or pick **Custom URL / File...** inside any picker.
* **Swap Individual Tiles (`Shift + Click`):** Hold **Shift** and click any single tile on the grid or an individual portal/boost color to mix and match granular pieces.
* **Drag & Drop `.png` Files:** Drag a local `.png` file directly onto the main `tiles.png` grid (`640×440`) or onto any Portal/Boost (`200×40`), Splat (`840×240`), or Gravity Well (`40×40`) slot to drop it straight in.
* **Undo / Redo:** Use the **↶ / ↷** buttons or **`Ctrl + Z` / `Ctrl + Y`** at any time.

## Applying & Exporting Your Pack

A status indicator next to **Apply to Profile** tells you whether your mix needs an image upload:
* **`✓ No upload needed`:** Every active file uses a direct URL (for example, swapping portals, boosts, or splats between stock packs, or using an already-uploaded custom `tiles.png`). Click **Apply to Profile** to populate TagPro's form in one click.
* **`⚠ tiles.png needs upload`:** You blended tiles inside `tiles.png` or loaded a local file from your computer. Click **Apply to Profile** to copy `tiles.png` to your clipboard (`Ctrl + V` directly onto [Imgur](https://imgur.com), right-click → **Copy image address**, and paste), or click **Download...** (`Shift + Click` for an instant full `.zip`).

## Presets & Share Codes

* Click **Presets...** to save named mixes locally in your browser or copy a compact **`TPB2:`** share code to send your exact texture mix to friends or enemies.

## License

MIT - created by **Logicus**.
