ЛОКАЛЬНЫЕ ШРИФТЫ (OFFLINE / ENTERPRISE)
=======================================

По умолчанию index.html подключает Yeseva One и Philosopher через Google Fonts
с безопасным откатом на системную антикву (Georgia / Times New Roman).

Чтобы сделать сборку на 100% автономной (для закрытых сетей без доступа
к fonts.googleapis.com):
1. Поместите сюда файлы .woff2:
   - yeseva-one-400.woff2
   - philosopher-400.woff2
   - philosopher-400-italic.woff2
2. Раскомментируйте блок @font-face в начале css/tokens.css и удалите <link> на fonts.googleapis.com из index.html.
