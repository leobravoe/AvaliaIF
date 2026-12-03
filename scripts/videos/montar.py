"""
Monta os vídeos de ajuda a partir das cenas capturadas (docs/VIDEOS.md).

    python scripts/videos/montar.py [computador|celular] [id...]

Lê scripts/videos/videos.json, as cenas do AvaliaIF (dados-locais/videos/<id>/<dispositivo>/cenas.json)
e as cenas de sites externos (scripts/videos/roteiros/<id>.externo.json, com as imagens em
dados-locais/videos/<id>/externo/). Desenha o mouse (computador) ou o toque (celular), as legendas,
os atalhos e as transições, e grava frontend/src/assets/videos/<id>-<dispositivo>.mp4.
"""
import json
import math
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CFG = json.load(open(os.path.join(ROOT, 'scripts', 'videos', 'videos.json'), encoding='utf-8'))
FPS = CFG['fps']
C = CFG['cores']
FONTS = {}


def font(size, bold=False):
    key = (size, bold)
    if key not in FONTS:
        FONTS[key] = ImageFont.truetype(CFG['fontes']['negrito' if bold else 'normal'], size)
    return FONTS[key]


def ease(t):
    return t * t * (3 - 2 * t)


def ease_out(t):
    return 1 - (1 - t) ** 3


def wrap(text, fnt, width):
    lines, line = [], ''
    for word in text.split(' '):
        test = (line + ' ' + word).strip()
        if fnt.getlength(test) <= width or not line:
            line = test
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


# ---------- sprites (desenhados em 4x e reduzidos, para bordas suaves) ----------

def arrow_sprite(scale, pressed):
    k = 4 * scale * (0.9 if pressed else 1)
    pts = [(0, 0), (0, 17), (4.2, 13.1), (7.2, 19.8), (10, 18.6), (7.1, 12.1), (12.6, 12.1)]
    pad = 6 * 4
    size = (int(14 * k + pad * 2), int(21 * k + pad * 2))
    shadow = Image.new('L', size, 0)
    ImageDraw.Draw(shadow).polygon([(pad + x * k + 3 * 4, pad + y * k + 4 * 4) for x, y in pts], fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(3 * 4))
    img = Image.new('RGBA', size, (0, 0, 0, 0))
    img.putalpha(shadow)
    d = ImageDraw.Draw(img)
    poly = [(pad + x * k, pad + y * k) for x, y in pts]
    d.polygon(poly, fill='#111827')
    inner = [(pad + x * k, pad + y * k) for x, y in shrink(pts, 1.25)]
    d.polygon(inner, fill='#fde68a' if pressed else 'white')
    img = img.resize((size[0] // 4, size[1] // 4), Image.LANCZOS)
    return img, (pad // 4, pad // 4)


def shrink(pts, amount):
    cx = sum(x for x, _ in pts) / len(pts)
    cy = sum(y for _, y in pts) / len(pts)
    out = []
    for x, y in pts:
        dx, dy = x - cx, y - cy
        dist = math.hypot(dx, dy) or 1
        out.append((x - dx / dist * amount, y - dy / dist * amount))
    return out


def touch_sprite(radius, pressed):
    r = radius * 4 * (0.82 if pressed else 1)
    size = int(radius * 4 * 2 + 40 * 4)
    c = size / 2
    shadow = Image.new('L', (size, size), 0)
    ImageDraw.Draw(shadow).ellipse((c - r, c - r + 8, c + r, c + r + 8), fill=90)
    shadow = shadow.filter(ImageFilter.GaussianBlur(10 * 4 / 2))
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    img.putalpha(shadow)
    d = ImageDraw.Draw(img)
    d.ellipse((c - r, c - r, c + r, c + r), fill=(255, 255, 255, 150), outline=(15, 23, 42, 190), width=int(3 * 4))
    d.ellipse((c - r * 0.35, c - r * 0.35, c + r * 0.35, c + r * 0.35), fill=(15, 23, 42, 70))
    img = img.resize((size // 4, size // 4), Image.LANCZOS)
    return img, (size // 8, size // 8)


def ripple_sprite(radius, alpha, width):
    size = int(radius * 2 + width * 2 + 8) * 4
    c = size / 2
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    r = radius * 4
    rgb = tuple(int(C['clique'][i:i + 2], 16) for i in (1, 3, 5))
    ImageDraw.Draw(img).ellipse((c - r, c - r, c + r, c + r), outline=rgb + (int(255 * alpha),), width=int(width * 4))
    img = img.resize((size // 4, size // 4), Image.LANCZOS)
    return img, (size // 8, size // 8)


def paste(frame, sprite, x, y, opacity=1.0):
    img, (ox, oy) = sprite
    if opacity < 1:
        img = img.copy()
        img.putalpha(img.getchannel('A').point(lambda a: int(a * opacity)))
    frame.paste(img, (int(round(x - ox)), int(round(y - oy))), img)


# ---------- cenas ----------

def load_scenes(video, device):
    """Junta as partes do vídeo; devolve as cenas com imagens já no tamanho da área do vídeo."""
    base = os.path.join(ROOT, CFG['pastaQuadros'], video['id'])
    scenes = []
    for part in video['partes']:
        # Sites externos são usados no computador: no celular, a tela do computador aparece em recorte.
        recorte = part == 'externo' and device == 'celular'
        source_device = 'computador' if part == 'externo' else device
        sspec = CFG['dispositivos'][source_device]
        W, H = int(sspec['largura'] * sspec['escala']), int(sspec['altura'] * sspec['escala'])
        if part == 'externo':
            data = json.load(open(os.path.join(ROOT, 'scripts', 'videos', 'roteiros', video['id'] + '.externo.json'), encoding='utf-8'))
            folder = os.path.join(base, 'externo')
            items = data['cenas']
        else:
            data = json.load(open(os.path.join(base, device, 'cenas.json'), encoding='utf-8'))
            folder = os.path.join(base, device)
            items = [{'imagem': s['image'], 'passo': s['step'], 'legenda': s['text'], 'nota': s['note'], 'acoes': s['actions']} for s in data['scenes']]
        for item in items:
            img = Image.open(os.path.join(folder, item['imagem'])).convert('RGB')
            for box in item.get('borrar', []):
                region = img.crop(tuple(box)).filter(ImageFilter.GaussianBlur(10))
                img.paste(region, tuple(box[:2]))
            # Ajusta pela altura; uma página mais larga que 16:9 fica mais larga, e a câmera acompanha o mouse.
            s = H / img.height
            if img.width * s < W:
                s = W / img.width
            canvas = img.resize((max(W, round(img.width * s)), round(img.height * s)), Image.LANCZOS)
            if canvas.height < H:
                padded = Image.new('RGB', (canvas.width, H), '#e2e8f0')
                padded.paste(canvas, (0, 0))
                canvas = padded
            actions = []
            for a in item['acoes']:
                a = dict(a)
                if 'to' in a:
                    a['to'] = (a['to'][0] * s, a['to'][1] * s)
                actions.append(a)
            scenes.append({'image': canvas, 'step': item['passo'], 'text': item['legenda'], 'note': item.get('nota', ''), 'actions': actions, 'part': part, 'recorte': recorte})
    return scenes


class Renderer:
    def __init__(self, video, device):
        self.video, self.device = video, device
        self.spec = CFG['dispositivos'][device]
        self.scenes = load_scenes(video, device)
        self.mobile = device == 'celular'
        self.view = (int(self.spec['largura'] * self.spec['escala']), int(self.spec['altura'] * self.spec['escala']))
        self.band = self.spec['faixa']
        self.size = (self.view[0], self.view[1] + self.band)
        # Recorte: janela que acompanha o mouse sobre a tela do computador, ampliada para o celular.
        desk = CFG['dispositivos']['computador']
        ch = int(desk['altura'] * desk['escala'] * 0.74)
        self.recorte_crop = (int(ch * self.view[0] / self.view[1]), ch)
        cursor_scale = desk['cursor'] * ((self.view[1] / ch) * 0.62 if self.mobile else 1)
        self.arrow = {False: arrow_sprite(cursor_scale, False), True: arrow_sprite(cursor_scale, True)}
        tr = self.spec.get('toque', 30)
        self.finger = {False: touch_sprite(tr, False), True: touch_sprite(tr, True)}
        self.mode(self.scenes[0])
        self.pos = (self.view[0] * 0.55, self.view[1] * 0.7)
        self.last_content = None
        self.pressed = False
        self.touch_alpha = 0.0
        self.camera = None
        self.last = None
        self.count = 0
        out_dir = os.path.join(ROOT, CFG['pastaSaida'])
        os.makedirs(out_dir, exist_ok=True)
        self.out = os.path.join(out_dir, f"{video['id']}-{device}.mp4")
        self.ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{self.size[0]}x{self.size[1]}', '-r', str(FPS), '-i', '-',
                                    '-c:v', 'libx264', '-preset', 'slow', '-crf', str(CFG['crf']), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', self.out], stdin=subprocess.PIPE)

    def mode(self, scene):
        """Mouse ou toque e enquadramento da cena: tela inteira ou recorte que acompanha o mouse."""
        self.touch = self.mobile and not scene['recorte']
        self.crop = self.recorte_crop if scene['recorte'] else self.view
        self.frame_size = scene['image'].size
        self.ripple_radius = (self.spec.get('toque', 30) * 1.9) if self.touch else 34 * (1.0 if not self.mobile else 0.8)

    # ----- câmera do modo recorte -----
    def cam_target(self):
        cw, ch = self.crop
        fw, fh = self.frame_size
        x = min(max(self.pos[0], cw / 2), fw - cw / 2)
        y = min(max(self.pos[1], ch / 2), fh - ch / 2)
        return (x, y)

    def step_camera(self, snap=False):
        target = self.cam_target()
        if self.camera is None or snap:
            self.camera = target
        else:
            k = 0.09
            self.camera = (self.camera[0] + (target[0] - self.camera[0]) * k, self.camera[1] + (target[1] - self.camera[1]) * k)

    def view_of(self, img):
        cw, ch = self.crop
        if img.size == (cw, ch):
            return img if img.size == self.view else img.resize(self.view, Image.LANCZOS)
        x0, y0 = self.origin(img.size)
        part = img.crop((x0, y0, x0 + cw, y0 + ch))
        return part if part.size == self.view else part.resize(self.view, Image.LANCZOS)

    def to_view(self, x, y):
        cw, ch = self.crop
        if self.frame_size == (cw, ch):
            return x * self.view[0] / cw, y * self.view[1] / ch
        f = self.view[1] / ch
        x0, y0 = self.origin(self.frame_size)
        return (x - x0) * f, (y - y0) * f

    def origin(self, size):
        cw, ch = self.crop
        return (int(min(max(self.camera[0] - cw / 2, 0), size[0] - cw)), int(min(max(self.camera[1] - ch / 2, 0), size[1] - ch)))

    # ----- faixa da legenda -----
    def band_image(self, step, text, note):
        w, b = self.size[0], self.band
        img = Image.new('RGB', (w, b), C['faixa'])
        d = ImageDraw.Draw(img)
        size = self.spec['legenda']
        badge = int(size * 1.45)
        if self.mobile:
            top = 22
            if note:
                d.text((24, top), note, font=font(22), fill=C['nota'])
                top += 40
            if step:
                d.rounded_rectangle((24, top, 24 + badge, top + badge), 12, fill=C['numero'])
                d.text((24 + badge / 2, top + badge / 2), step, font=font(int(size * 0.8), True), fill=C['faixa'], anchor='mm')
            x = 24 + badge + 20 if step else 24
            for i, line in enumerate(wrap(text, font(size), w - x - 24)[:4]):
                d.text((x, top + i * size * 1.28), line, font=font(size), fill='white')
        else:
            cy = b / 2
            x = 32
            if step:
                d.rounded_rectangle((x, cy - badge / 2, x + badge, cy + badge / 2), 12, fill=C['numero'])
                d.text((x + badge / 2, cy), step, font=font(int(size * 0.8), True), fill=C['faixa'], anchor='mm')
                x += badge + 24
            note_w = font(22).getlength(note) + 40 if note else 0
            lines = wrap(text, font(size), w - x - note_w - 20)[:2]
            for i, line in enumerate(lines):
                d.text((x, cy + (i - (len(lines) - 1) / 2) * size * 1.25), line, font=font(size), fill='white', anchor='lm')
            if note:
                d.text((w - 32, cy), note, font=font(22), fill=C['nota'], anchor='rm')
        return img

    # ----- quadro -----
    def emit(self, scene, base, fade_from=None, fade=0.0, keys=None, ripple=None, band_from=None, band_fade=0.0):
        self.frame_size = base.size
        self.step_camera()
        content = self.view_of(base)
        self.last_content = content
        if fade_from is not None and fade < 1:
            content = Image.blend(fade_from, content, ease(fade))
        frame = Image.new('RGB', self.size, C['faixa'])
        frame.paste(content, (0, 0))
        frame = frame.convert('RGBA')
        if keys:
            self.draw_keys(frame, keys)
        x, y = self.to_view(*self.pos)
        if ripple is not None:
            t = ease_out(ripple)
            paste(frame, ripple_sprite(self.ripple_radius * (0.35 + 0.9 * t), 1 - ripple, 4 if not self.mobile else 5), x, y)
        if self.touch:
            if self.touch_alpha > 0.01:
                paste(frame, self.finger[self.pressed], x, y, self.touch_alpha)
        else:
            paste(frame, self.arrow[self.pressed], x, y)
        band = self.band_image(scene['step'], scene['text'], scene['note'])
        if band_from is not None and band_fade < 1:
            band = Image.blend(band_from, band, ease(band_fade))
        frame.paste(band, (0, self.view[1]))
        self.ff.stdin.write(frame.convert('RGB').tobytes())
        self.count += 1

    def draw_keys(self, frame, keys):
        names, label = keys
        d = ImageDraw.Draw(frame, 'RGBA')
        s = 1.3 if not self.mobile else 1.15
        if self.mobile:
            text = label[0].upper() + label[1:]
            f = font(int(34 * s), True)
            w = f.getlength(text) + 70
            x0, y0 = (self.view[0] - w) / 2, self.view[1] * 0.42
            d.rounded_rectangle((x0, y0, x0 + w, y0 + 76 * s), 38 * s, fill=(15, 23, 42, 235))
            d.text((x0 + w / 2, y0 + 38 * s), text, font=f, fill='white', anchor='mm')
            return
        caps = [n for n in names]
        f = font(int(30 * s), True)
        widths = [f.getlength(n) + 46 * s for n in caps]
        total = sum(widths) + (len(caps) - 1) * 44 * s + font(int(24 * s)).getlength(label) + 60 * s
        x = (self.view[0] - total) / 2
        y = self.view[1] / 2 - 60 * s
        d.rounded_rectangle((x - 28 * s, y - 22 * s, x + total + 8 * s, y + 100 * s), 22 * s, fill=(255, 255, 255, 245), outline=C['clique'], width=4)
        for i, (n, w) in enumerate(zip(caps, widths)):
            d.rounded_rectangle((x, y, x + w, y + 78 * s), 12 * s, fill='#f8fafc', outline='#94a3b8', width=4)
            d.rounded_rectangle((x, y + 66 * s, x + w, y + 78 * s), 12 * s, fill='#cbd5e1')
            d.text((x + w / 2, y + 36 * s), n, font=f, fill='#0f172a', anchor='mm')
            x += w
            if i < len(caps) - 1:
                d.text((x + 22 * s, y + 39 * s), '+', font=f, fill='#0f172a', anchor='mm')
                x += 44 * s
        d.text((x + 24 * s, y + 39 * s), label, font=font(int(24 * s)), fill='#334155', anchor='lm')

    # ----- cartões de abertura e de fim -----
    def card(self, title_lines, body, seconds, kicker):
        w, h = self.size
        img = Image.new('RGB', (w, h), C['cartaoFundo'])
        d = ImageDraw.Draw(img)
        big = font(60 if not self.mobile else 50, True)
        small = font(34 if not self.mobile else 32)
        margin = 90 if not self.mobile else 50
        lines = []
        for t in title_lines:
            lines += [(l, big, C['cartaoTitulo']) for l in wrap(t, big, w - margin * 2)]
        body_lines = []
        for t in body:
            body_lines += [(l, small, C['cartaoTexto']) for l in wrap(t, small, w - margin * 2)] + [('', small, None)]
        total = len(lines) * 76 + 40 + len(body_lines) * 48
        y = (h - total) / 2
        d.text((w / 2, y - 70), kicker, font=font(28, True), fill=C['numero'], anchor='mm')
        for text, f, color in lines:
            d.text((w / 2, y), text, font=f, fill=color, anchor='mm')
            y += 76
        y += 40
        for text, f, color in body_lines:
            if text:
                d.text((w / 2, y), text, font=f, fill=color, anchor='mm')
            y += 48 if text else 18
        return img, seconds

    def write_still(self, img, seconds, fade_in=None):
        n = int(seconds * FPS)
        for i in range(n):
            frame = img
            if fade_in is not None and i < int(CFG['transicao'] * FPS):
                frame = Image.blend(fade_in, img, ease(i / (CFG['transicao'] * FPS)))
            self.ff.stdin.write(frame.tobytes())
            self.count += 1

    # ----- execução das ações -----
    def run(self):
        intro, secs = self.card([self.video['titulo']], [], 1.8, 'AvaliaIF · passo a passo')
        self.write_still(intro, secs)
        prev_image, prev_band = None, None
        for index, scene in enumerate(self.scenes):
            base = scene['image']
            band_now = self.band_image(scene['step'], scene['text'], scene['note'])
            tn = int(CFG['transicao'] * FPS)
            # Transição: do cartão de abertura ou da cena anterior para esta.
            switch = prev_image is None or scene['recorte'] != self.scenes[index - 1]['recorte'] or scene['part'] != self.scenes[index - 1]['part']
            prev_content = self.last_content
            if switch:
                # Nova parte (ou início): o mouse ou o toque começa perto do primeiro alvo.
                self.mode(scene)
                self.touch_alpha = 0.0
                self.pressed = False
                first_move = next((a['to'] for a in scene['actions'] if 'to' in a), None)
                if first_move:
                    self.pos = first_move
                self.step_camera(snap=True)
            if prev_image is None:
                for _ in range(tn):
                    self.emit(scene, base)
            elif prev_image is not base:
                for i in range(tn):
                    self.emit(scene, base, fade_from=prev_content, fade=(i + 1) / tn, band_from=prev_band, band_fade=(i + 1) / tn)
            elif band_now.tobytes() != prev_band.tobytes():
                for i in range(int(0.25 * FPS)):
                    self.emit(scene, base, band_from=prev_band, band_fade=(i + 1) / int(0.25 * FPS))
            for a in scene['actions']:
                self.do(scene, base, a)
            prev_image, prev_band = base, band_now
        end, secs = self.card(['Resumo'], self.video['resumo'], 4.5, self.video['titulo'])
        # Último quadro da cena para o cartão final, com transição.
        last = Image.new('RGB', self.size, C['faixa'])
        last.paste(self.last_content, (0, 0))
        last.paste(prev_band, (0, self.view[1]))
        self.write_still(end, secs, fade_in=last)
        self.ff.stdin.close()
        self.ff.wait()
        print(f"{os.path.relpath(self.out, ROOT)}: {self.count / FPS:.1f} s")

    def do(self, scene, base, a):
        kind = a['kind']
        if kind == 'jump':
            self.pos = tuple(a['to'])
        elif kind == 'press':
            self.pressed = True
        elif kind == 'release':
            self.pressed = False
        elif kind == 'hold':
            for _ in range(int(a['seconds'] * FPS)):
                self.emit(scene, base)
        elif kind == 'keys':
            for _ in range(int(a['seconds'] * FPS)):
                self.emit(scene, base, keys=(a['keys'], a['label']))
        elif kind == 'move':
            start, end = self.pos, tuple(a['to'])
            n = max(1, int(a['seconds'] * FPS))
            if self.touch:
                # O dedo sai da tela, vai até o alvo e aparece ali.
                for i in range(1, n + 1):
                    t = i / n
                    if t < 0.35:
                        self.touch_alpha = max(0.0, self.touch_alpha - 0.18)
                    else:
                        self.pos = end
                        self.touch_alpha = min(1.0, self.touch_alpha + 0.12) if t > 0.6 else self.touch_alpha
                    self.emit(scene, base)
                self.pos = end
                return
            dist = math.hypot(end[0] - start[0], end[1] - start[1])
            # Trajetória levemente curva, como a mão faz.
            nx, ny = (-(end[1] - start[1]) / dist, (end[0] - start[0]) / dist) if dist else (0, 0)
            bend = min(80, dist * 0.12)
            ctrl = ((start[0] + end[0]) / 2 + nx * bend, (start[1] + end[1]) / 2 + ny * bend)
            for i in range(1, n + 1):
                t = ease(i / n)
                self.pos = ((1 - t) ** 2 * start[0] + 2 * (1 - t) * t * ctrl[0] + t * t * end[0],
                            (1 - t) ** 2 * start[1] + 2 * (1 - t) * t * ctrl[1] + t * t * end[1])
                self.emit(scene, base)
        elif kind == 'click':
            n = max(1, int(a['seconds'] * FPS))
            if self.touch:
                self.touch_alpha = 1.0
            for i in range(n):
                self.pressed = i < n * 0.35
                self.emit(scene, base, ripple=i / n)
            self.pressed = False
            if self.touch:
                steps = int(0.25 * FPS)
                for i in range(steps):
                    self.touch_alpha = 1 - (i + 1) / steps
                    self.emit(scene, base)
                self.touch_alpha = 0.0


def main():
    args = sys.argv[1:]
    devices = [a for a in args if a in CFG['dispositivos']] or list(CFG['dispositivos'])
    ids = [a for a in args if a not in CFG['dispositivos']]
    for video in CFG['videos']:
        if ids and video['id'] not in ids:
            continue
        for device in devices:
            Renderer(video, device).run()


if __name__ == '__main__':
    main()
