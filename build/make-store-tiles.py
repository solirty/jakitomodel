# Kafelki i ikony paczki MSIX dla Microsoft Store (build/appx), skalowane z build/icon.png.
# Uruchomienie: python build/make-store-tiles.py (wymaga Pillow). Wynik jest w repozytorium.
from pathlib import Path
from PIL import Image

here = Path(__file__).parent
out = here / 'appx'
out.mkdir(exist_ok=True)
icon = Image.open(here / 'icon.png').convert('RGBA')


def tile(w, h, icon_size):
    """Ikona na przezroczystym tle, wyśrodkowana; Start dokłada kolor akcentu albo nic."""
    canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    scaled = icon.resize((icon_size, icon_size), Image.LANCZOS)
    canvas.alpha_composite(scaled, ((w - icon_size) // 2, (h - icon_size) // 2))
    return canvas


def save(img, name):
    img.save(out / name, optimize=True)


for scale in (100, 200, 400):
    k = scale / 100
    suffix = '' if scale == 100 else f'.scale-{scale}'
    save(tile(round(50 * k), round(50 * k), round(50 * k)), f'StoreLogo{suffix}.png')
    save(tile(round(44 * k), round(44 * k), round(44 * k)), f'Square44x44Logo{suffix}.png')
    save(tile(round(71 * k), round(71 * k), round(52 * k)), f'SmallTile{suffix}.png')
    save(tile(round(150 * k), round(150 * k), round(96 * k)), f'Square150x150Logo{suffix}.png')
    save(tile(round(310 * k), round(150 * k), round(96 * k)), f'Wide310x150Logo{suffix}.png')
    save(tile(round(310 * k), round(310 * k), round(200 * k)), f'LargeTile{suffix}.png')

# ikona na pasku zadań i w Eksploratorze: dokładne rozmiary, bez tła kafelka
for size in (16, 24, 32, 48, 256):
    save(tile(size, size, size), f'Square44x44Logo.targetsize-{size}.png')
    save(tile(size, size, size), f'Square44x44Logo.targetsize-{size}_altform-unplated.png')

print(len(list(out.glob('*.png'))), 'plików w', out)
