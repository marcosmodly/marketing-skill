---
title: marketing-skill
format: portrait
music: mallets
bpm: 112.5
energy: 5
accent: #ffcc33
ink: #17102b
paper: #f7f4ff
font: Archivo
---

1. [3d: run stops=ask,machine,stamp count=5 ask="make a video for my launch" src=pictures/promo.jpg,pictures/how-to.jpg,pictures/text-chat.jpg,pictures/quiz.jpg,pictures/pixel.jpg] [name: One line in, five videos out]
2. [screen: assets/promo.mp4 focus=50,50 to=50,50 zoom=1.03 to-zoom=1.08 tilt=0,0,0] [4] [hit] [name: The ad]
3. [screen: assets/how-to.mp4 focus=50,50 to=50,50 zoom=1.03 to-zoom=1.08 tilt=0,0,0] [4] [hit] [name: The how-to]
4. [screen: assets/text-chat.mp4 focus=50,47 to=50,47 zoom=1.12 to-zoom=1.18 tilt=0,0,0] [4] [hit] [name: The text chat]
5. [screen: assets/quiz.mp4 focus=50,46 to=50,46 zoom=1.1 to-zoom=1.16 tilt=0,0,0] [4] [hit] [name: The quiz]
6. [screen: assets/pixel.mp4 focus=50,56 to=50,56 zoom=1.3 to-zoom=1.36 tilt=0,0,0] [4] [hit] [name: The pixel art]
7. [screen: assets/3d.mp4 from=.45 focus=50,50 to=50,50 zoom=1.03 to-zoom=1.08 tilt=0,0,0] [4] [name: The 3D robot]
8. [html: shots/shelf.html] [ink] [7] [hit: big] [name: The shelf]
9. Say what it's for. Claude makes it. [end] [accent] [9] [hit] [run: claude plugin marketplace add marcosmodly/marketing-skill ;; claude plugin install marketing-skill@marketing-skill] [note: Free, and MIT licensed] [name: The end card]
