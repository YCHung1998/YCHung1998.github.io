#!/usr/bin/env python3
# 用法：python3 scripts/make-project-svgs.py site/static/projects-img
# 產生專案卡片示意圖（320x180，統一配色；不含任何真實資料）
import math, random, sys, os
OUT = sys.argv[1]
BG, INK, BLUE, BLUE2, ACC, RED, GRAY, LINE = '#eef3f8', '#16202a', '#2b5c8c', '#9db8d3', '#dc9c00', '#c0392b', '#586572', '#c9d3dd'
FONT = 'font-family="-apple-system,PingFang TC,Noto Sans TC,sans-serif"'
def svg(name, body, title):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" role="img" aria-label="{title}"><rect width="320" height="180" fill="{BG}"/>{body}</svg>\n'
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(s)
def text(x, y, t, size=11, fill=INK, anchor='middle', weight='400'):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}" {FONT}>{t}</text>'
def box(x, y, w, h, fill='#fff', stroke=BLUE, r=6, sw=1.5):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'
def arrow(x1, y1, x2, y2, c=GRAY):
    a = math.atan2(y2 - y1, x2 - x1); hx, hy = x2 - 7 * math.cos(a - .45), y2 - 7 * math.sin(a - .45); kx, ky = x2 - 7 * math.cos(a + .45), y2 - 7 * math.sin(a + .45)
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{c}" stroke-width="1.6"/><path d="M{x2},{y2} L{hx:.1f},{hy:.1f} L{kx:.1f},{ky:.1f} z" fill="{c}"/>'
rnd = random.Random(7)

# 1 訓練資料平台：原始資料 → 三段處理 → 每段存檔可比對
b = f'<ellipse cx="34" cy="62" rx="20" ry="7" fill="#fff" stroke="{BLUE}" stroke-width="1.5"/><path d="M14,62 v46 a20,7 0 0 0 40,0 v-46" fill="#fff" stroke="{BLUE}" stroke-width="1.5"/>' + text(34, 128, '原始資料', 10, GRAY)
for i, (lab, c) in enumerate([('通用清洗', BLUE), ('標註修正', BLUE), ('客戶規則', ACC)]):
    x = 78 + i * 80
    b += arrow(x - 18 if i else 58, 85, x - 4, 85) + box(x, 66, 62, 38, stroke=c) + text(x + 31, 89, lab, 11)
    b += f'<rect x="{x + 14}" y="118" width="34" height="22" rx="3" fill="{BLUE2}"/><rect x="{x + 18}" y="114" width="34" height="22" rx="3" fill="#fff" stroke="{BLUE}"/>' + text(x + 35, 129, 'parquet', 8, BLUE) + f'<line x1="{x + 31}" y1="104" x2="{x + 31}" y2="113" stroke="{GRAY}" stroke-dasharray="2 2"/>'
b += text(160, 32, '先定資料契約，每一步都留下可比對的中間產物', 11, INK, weight='600') + text(160, 162, 'schema 契約 · 可追溯到哪一次抓取', 10, GRAY)
svg('data-platform', b, '訓練資料平台示意圖')

# 2 批次評估框架：模型 × 資料集矩陣，只重算受影響的格子
b = text(160, 26, '模型版本 × 資料集，只重算受影響的段落', 11, INK, weight='600')
for j in range(4): b += text(112 + j * 48, 50, f'資料 {chr(65 + j)}', 10, GRAY)
for i in range(4):
    b += text(62, 76 + i * 26, f'模型 v{i + 1}', 10, GRAY)
    for j in range(4):
        new = i == 3; c = ACC if new else BLUE2
        b += f'<rect x="{92 + j * 48}" y="{62 + i * 26}" width="40" height="20" rx="4" fill="{c}" opacity="{1 if new else .55}"/>'
        b += text(112 + j * 48, 76 + i * 26, '重算' if new else '快取', 9, '#fff' if new else BLUE)
b += text(160, 172, '特徵 → 檢索 → 指標，分段快取', 10, GRAY)
svg('eval-framework', b, '批次評估框架示意圖')

# 3 即時事件偵測：動態訊號 + 穩定/變動狀態 + 觸發點
b = text(160, 24, '便宜的訊號每幀看，模型只在關鍵時刻看一次', 11, INK, weight='600')
b += f'<rect x="20" y="40" width="280" height="90" rx="6" fill="#fff" stroke="{LINE}"/>'
b += f'<rect x="92" y="40" width="70" height="90" fill="{ACC}" opacity=".16"/><rect x="200" y="40" width="54" height="90" fill="{ACC}" opacity=".16"/>'
pts = []
for k in range(0, 281, 4):
    x = 20 + k; burst = (92 <= x <= 162) or (200 <= x <= 254)
    y = 112 - (rnd.uniform(18, 58) if burst else rnd.uniform(0, 8)); pts.append(f'{x},{y:.1f}')
b += f'<polyline points="{" ".join(pts)}" fill="none" stroke="{BLUE}" stroke-width="1.6"/>'
for x, ok in [(166, True), (258, False)]:
    c = RED if ok else GRAY
    b += f'<line x1="{x}" y1="40" x2="{x}" y2="130" stroke="{c}" stroke-width="2" stroke-dasharray="4 3"/>' + text(x, 145, '觸發 ✓' if ok else '手經過 ✗', 10, c)
b += text(56, 145, '穩定', 10, GRAY) + text(127, 54, '變動', 10, ACC)
b += text(160, 170, '狀態機 + 遲滯 · 邊緣裝置', 10, GRAY)
svg('edge-trigger', b, '即時事件偵測示意圖')

# 4 線上錯誤回收：迴圈
b = text(160, 22, '把線上錯誤接回標註與訓練', 11, INK, weight='600')
labs = ['線上回報', '排除誤報', '分組派工', '標註修正', '重新訓練']
cx, cy, R = 160, 100, 58
for i, lab in enumerate(labs):
    a = -math.pi / 2 + i * 2 * math.pi / 5; x, y = cx + R * math.cos(a), cy + R * math.sin(a)
    a2 = -math.pi / 2 + (i + 1) * 2 * math.pi / 5
    b += arrow(cx + R * math.cos(a + .32), cy + R * math.sin(a + .32), cx + R * math.cos(a2 - .32), cy + R * math.sin(a2 - .32), BLUE2)
    b += box(x - 34, y - 12, 68, 24, stroke=ACC if i == 0 else BLUE) + text(x, y + 4, lab, 10)
svg('error-loop', b, '線上錯誤回收示意圖')

# 5 合成資料生成：容器 + 拼貼的前景物件 + 有效區域
b = text(160, 22, '把前景素材拼到背景，產生訓練資料', 11, INK, weight='600')
b += box(40, 36, 150, 120, fill='#fff', stroke=GRAY) + f'<rect x="54" y="50" width="122" height="92" fill="none" stroke="{ACC}" stroke-dasharray="5 3"/>' + text(115, 170, '只在有效區域內擺放', 9, ACC)
for (x, y, w, h, rot, c) in [(62, 58, 40, 26, -12, BLUE), (110, 70, 30, 44, 8, RED), (70, 100, 46, 30, 4, ACC), (128, 112, 36, 22, -6, BLUE)]:
    b += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="{c}" opacity=".75" transform="rotate({rot} {x + w / 2} {y + h / 2})"/>'
b += arrow(200, 96, 226, 96)
for k, c in enumerate([BLUE, RED, ACC]): b += f'<rect x="{236 + k * 4}" y="{60 + k * 26}" width="46" height="20" rx="4" fill="{c}" opacity=".75"/>'
b += text(262, 150, '前景素材', 10, GRAY)
svg('synthetic-data', b, '合成資料生成示意圖')

# 6 病理嗓音分類：波形 → 頻譜 → 分類
b = text(160, 24, '嗓音訊號 → 頻譜特徵 → 病理分類', 11, INK, weight='600')
pts = [f'{20 + k},{90 + 30 * math.sin(k / 5) * math.exp(-((k - 50) / 40) ** 2) + rnd.uniform(-4, 4):.1f}' for k in range(0, 100, 2)]
b += f'<polyline points="{" ".join(pts)}" fill="none" stroke="{BLUE}" stroke-width="1.6"/>' + text(70, 140, '聲音波形', 10, GRAY)
b += arrow(124, 90, 146, 90)
for k in range(12):
    h = 10 + 50 * abs(math.sin(k * .7 + 1)) * (1 - k / 16); b += f'<rect x="{152 + k * 7}" y="{120 - h:.1f}" width="5" height="{h:.1f}" fill="{BLUE2}"/>'
b += text(194, 140, 'FFT / wav2vec', 10, GRAY) + arrow(240, 90, 258, 90)
for k, (lab, w) in enumerate([('類別 1', 52), ('類別 2', 20), ('類別 3', 12)]):
    b += f'<rect x="264" y="{66 + k * 18}" width="{w * .9:.0f}" height="12" rx="2" fill="{ACC if k == 0 else BLUE2}"/>' + text(262, 76 + k * 18, lab, 8, GRAY, 'end')
b += text(160, 168, '2023 AI CUP 金牌 · 多模型整合 + SHAP 解釋', 10, GRAY)
svg('voice-classification', b, '病理嗓音分類示意圖')

# 8 農作物影像辨識：作物縮圖 → 類別
b = text(160, 24, '作物影像 → 作物類別', 11, INK, weight='600')
cols = ['#6aa84f', '#93c47d', '#38761d', '#b6d7a8', '#e6b800', '#8fbc5a']
for i in range(6):
    x, y = 28 + (i % 3) * 52, 40 + (i // 3) * 58
    b += box(x, y, 44, 48, fill='#fff', stroke=LINE) + f'<path d="M{x + 22},{y + 40} C{x + 4},{y + 30} {x + 8},{y + 10} {x + 22},{y + 6} C{x + 36},{y + 10} {x + 40},{y + 30} {x + 22},{y + 40} z" fill="{cols[i]}"/><line x1="{x + 22}" y1="{y + 8}" x2="{x + 22}" y2="{y + 42}" stroke="#fff" stroke-width="1.2"/>'
b += arrow(190, 98, 212, 98)
for k, (lab, w) in enumerate([('作物 A', 64), ('作物 B', 18), ('作物 C', 10)]):
    b += f'<rect x="222" y="{76 + k * 18}" width="{w}" height="12" rx="2" fill="{ACC if k == 0 else BLUE2}"/>' + text(220, 86 + k * 18, '', 8)
    b += text(222 + w + 4, 86 + k * 18, lab, 9, GRAY, 'start')
b += text(160, 170, '2022 AI CUP 秋季賽 · 多模型整合', 10, GRAY)
svg('crop-recognition', b, '農作物影像辨識示意圖')

# 9 碩士論文：3D 腦影像 → OMT 映射到立方體 → 分割
b = text(160, 24, '最佳質量傳輸：把 3D 腦影像映射到立方體', 11, INK, weight='600')
b += f'<ellipse cx="66" cy="96" rx="44" ry="38" fill="#e7d9e7" stroke="{BLUE}" stroke-width="1.5"/><path d="M40,90 C55,70 80,70 92,92 M46,108 C62,96 82,104 90,114" fill="none" stroke="{BLUE}" opacity=".5"/><circle cx="76" cy="88" r="10" fill="{RED}" opacity=".7"/>'
b += arrow(118, 96, 146, 96) + text(132, 86, 'OMT', 10, ACC, weight='600')
b += f'<path d="M160,70 l60,0 l22,-16 l-60,0 z" fill="#d8e4ef" stroke="{BLUE}"/><path d="M220,70 l22,-16 l0,60 l-22,16 z" fill="#c4d4e4" stroke="{BLUE}"/><rect x="160" y="70" width="60" height="60" fill="#eef3f8" stroke="{BLUE}"/><rect x="182" y="88" width="18" height="18" fill="{RED}" opacity=".7"/>'
b += arrow(250, 96, 272, 96) + text(290, 100, '分割', 11, INK)
b += text(66, 150, '原始影像', 10, GRAY) + text(200, 150, '空間浪費少 75%', 10, GRAY)
svg('omt-thesis', b, '碩士論文 OMT 腦瘤分割示意圖')

print('ok')
