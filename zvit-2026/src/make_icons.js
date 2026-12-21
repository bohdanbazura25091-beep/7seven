// Рендер іконок react-icons → PNG (для слайдів з гумором)
const React = require("react"), { renderToStaticMarkup } = require("react-dom/server"), sharp = require("sharp"), fs = require("fs"), path = require("path");
const fa = require("react-icons/fa");
const list = { bus: fa.FaBusAlt, crown: fa.FaCrown, search: fa.FaSearch, rocket: fa.FaRocket, snow: fa.FaSnowflake, curtain: fa.FaTheaterMasks, clock: fa.FaClock, target: fa.FaBullseye };
(async () => {
  for (const [n, I] of Object.entries(list)) {
    const svg = renderToStaticMarkup(React.createElement(I, { size: 512, color: "#FFFFFF" }));
    await sharp(Buffer.from(svg)).resize(256, 256).png().toFile(path.join(__dirname, "icons", n + ".png"));
  }
  console.log("ok");
})();
