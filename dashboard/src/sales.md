---
title: Sales & trading
toc: false
---

```js
import {cockpit} from "./components/cockpit.js";
import {nextPage} from "./components/story.js";
const deals = await FileAttachment("data/deals.json").json();
```

<div class="ck-title">
  <h1>Sales & trading</h1>
  <p>Every sale and purchase, deal by deal, in four tabs that share one set of filters. Click any tile, bar, slice, cell or day and every visual on every tab filters with it. Ctrl-click to pick several; Esc clears.</p>
</div>

```js
display(cockpit(deals));
```

```js
display(nextPage(1));
```
