# 專案卡片配圖工具（macOS）

首頁「專案」的配圖規則：repo 裡有圖（README 圖、結果圖、報告或簡報裡的圖）就用 repo 的圖；真的沒有才用 `../make-project-svgs.py` 畫的示意圖。

- `render.swift`：把 PDF 指定頁面轉成 PNG，用來從報告／簡報裡找圖。
  `swiftc -O render.swift -o render && ./render report.pdf out/ 2.5 4,22`
- `compose.swift`：把幾塊圖（原圖、結果）各自置中裁切後並排成 16:9，讓卡片縮圖看得清楚。
  `swiftc -O compose.swift -o compose && ./compose out.jpg 960 540 6 "a.png:x,y,w,h" "b.png:x,y,w,h"`

注意：報告頁首、封面、聯絡資訊頁有學號、姓名、email，裁切時不要包進去。
