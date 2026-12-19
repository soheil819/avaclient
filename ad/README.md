# Optional AvaRoute announcement

No announcement is configured by default. To show one, add **`ad/popup.json`** to the public repository's **`main`** branch. The client checks this one file after it opens or returns to the foreground. An absent, disabled, expired, malformed or unreachable file shows no popup; ordinary app use continues. Removing the file or changing `enabled` to `false` hides the announcement on the next foreground check after GitHub's raw cache refreshes.

Example (do **not** put this in `popup.json` unless ready for it to be shown):

```json
{
  "version": 1,
  "enabled": true,
  "id": "winter-announcement",
  "title": "خبر تازه آواروت",
  "body": "نسخهٔ جدید آواروت آمادهٔ دریافت است.",
  "startsAt": "2027-01-05T00:00:00Z",
  "expiresAt": "2027-01-19T00:00:00Z",
  "link": {
    "label": "مشاهدهٔ نسخه‌ها",
    "url": "https://github.com/soheil819/avaroute/releases"
  }
}
```

- Title and body are literal text, not Markdown, HTML, images or scripts. Keep the UTF‑8 document under 4 KiB, title up to 100 characters and body up to 600 (line breaks allowed in the body).
- `startsAt`, `expiresAt`, and `link` are optional. Times use UTC in the format shown above. The link needs a label (up to 42 characters) and a plain HTTPS hostname/path without credentials, an explicit port, query parameters, or a fragment. It opens only when the user taps it.
- Dismissal is kept locally per `id`; use a new ID only for a new announcement. Use lowercase letters, digits, hyphens or underscores, up to 48 characters, starting with a letter or digit.
- The check sends no account credentials, device identifier, subscription link, or viewing/dismissal events. GitHub serves the same static manifest to everyone.

## Graphics with HTML and CSS

Add a `graphic` field to the same manifest. The app turns supported HTML tags into **native UI**, not a webpage. There is no JavaScript, WebView, external resource, network access from artwork, HTML link, remote image or downloaded font. Put the optional clickable link in the separate `link` field.

- In HTML, use `section` and `div` as containers; `h2` and `p` for text blocks; `span`, `strong`, and `br` inside text. Tags are lowercase. The only permitted attribute is a single `class="name"` (no inline styles). Nest at most six levels and use at most 32 elements. Keep HTML within 1,800 characters.
- CSS supports single class selectors like `.hero` (up to 16 rules, CSS at most 1,200 characters), no compound selectors or external styles. Allowed properties: `background-color`, `color`, `border-color` (hex colors), `padding`, `gap`, `border-width`, `border-radius`, `font-size` (integer `px` values), `font-weight` (400–800), `text-align` (left/right/center), `flex-direction` (row/column), `align-items` (flex-start/center/flex-end/stretch). Use box properties on containers; text styles on text blocks. Invalid graphic content hides the whole popup.
- Always keep the title/body and native Close button outside the graphic. The creative scrolls on small screens.

## Author in TypeScript

After `npm ci`, create a local TypeScript file, e.g. `ad/my-popup.ts`, with static data. Run `node ad/build-popup.cjs ad/my-popup.ts --stdout` to validate and preview JSON, or omit `--stdout` to write `ad/popup.json` for your review and commit. TypeScript is an **authoring** format only: the builder does not run code, and the app only downloads JSON. This example starts disabled:

```ts
import type {PromotionDraft} from '../AvaPromotionPolicy';

export default {
  version: 1,
  enabled: false,
  id: 'release-graphic',
  title: 'خبر تازه آواروت',
  body: 'یادداشت‌های انتشار را در گیت‌هاب بخوانید.',
  graphic: {
    html: `<section class="hero"><h2 class="heading">✦ نسخهٔ تازه</h2><p class="detail">به‌روزرسانی AvaRoute</p></section>`,
    css: `.hero { background-color: #123333; padding: 18px; border-radius: 16px; }
          .heading { color: #b6fff1; text-align: center; font-size: 24px; }
          .detail { color: #d3efea; text-align: center; }`,
  },
  link: {label: 'نسخه‌ها', url: 'https://github.com/soheil819/avaroute/releases'},
} satisfies PromotionDraft;
```
