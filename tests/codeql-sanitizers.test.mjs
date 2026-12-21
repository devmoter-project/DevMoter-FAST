import test from "node:test";
import assert from "node:assert/strict";
import { htmlToText } from "../server/attachments.mjs";


test("htmlToText drops markup, comments and script/style bodies in one pass", () => {
  assert.equal(htmlToText("<p>Hello <b>world</b></p>"), "Hello world");
  assert.equal(htmlToText("a<script>alert(1)</script>b<style>p{}</style>c<noscript>x</noscript>d"), "a b c d");
  assert.equal(htmlToText("<SCRIPT type='x'>if (a > b) {}</SCRIPT >ok"), "ok");
  assert.equal(htmlToText("x<!-- <script>bad</script> -->y"), "x y");
  assert.equal(htmlToText('<a title="a>b">link</a>'), "link");
  // Nested/split tags cannot reassemble into markup.
  assert.doesNotMatch(htmlToText("<scr<script>ipt>alert(1)</script>"), /<script/i);
  assert.doesNotMatch(htmlToText("<<script>script>alert(1)<</script>/script>"), /<script>/i);
  // Entities decode once: an escaped entity stays an entity.
  assert.equal(htmlToText("&amp;lt;b&amp;gt; &lt;i&gt; &quot;q&quot; &#39;s&#39;"), "&lt;b&gt; <i> \"q\" 's'");
  assert.equal(htmlToText("unterminated <b"), "unterminated");
});
