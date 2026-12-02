 (function () {
  var $ = function (id) { return document.getElementById(id); };

  // ---- Secure randomness (never Math.random) ----
  // Returns an unbiased integer in [0, max) using rejection sampling.
  function randInt(max) {
    var limit = Math.floor(4294967296 / max) * max, buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }
  function pick(str) { return str.charAt(randInt(str.length)); }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randInt(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---- Character sets ----
  var SETS = {
    up: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    lo: "abcdefghijklmnopqrstuvwxyz",
    nu: "0123456789",
    sy: "!@#$%^&*()-_=+[]{};:,.?/~"
  };
  var LOOKALIKE = /[0O1lI|]/g;

  var WORDS = ("able acorn active amber anchor apple arrow aspen atlas autumn badge bamboo basil beach berry bison blaze " +
    "bloom bridge bright brook cactus candle canyon cedar cherry cliff clover cobalt comet coral cosmic crane crystal daisy " +
    "delta desert dolphin dragon eagle ember falcon fern field flame forest frost galaxy garden ginger glacier golden harbor " +
    "hazel honey island ivory jasmine jungle kettle lantern lemon lilac lunar maple meadow mist mountain nectar ocean olive " +
    "orchid panda pebble pepper pine planet plum pond quartz rabbit raven river rocket saffron sailor shadow silver sky " +
    "spark spruce summit sunset tiger timber topaz tulip valley velvet violet willow winter wonder yellow zebra zephyr").split(" ");

  var mode = "pw", current = "";

  function cfg() {
    return {
      len: +$("len").value, up: $("up").checked, lo: $("lo").checked, nu: $("nu").checked, sy: $("sy").checked, am: $("am").checked,
      words: +$("words").value, cap: $("cap").checked, num: $("num").checked, sep: $("sep").value
    };
  }

  // Each generator returns { text, bits }
  function makePassword(c) {
    var pools = [];
    ["up", "lo", "nu", "sy"].forEach(function (k) {
      if (!c[k]) return;
      var s = SETS[k];
      if (c.am) s = s.replace(LOOKALIKE, "");
      if (s) pools.push(s);
    });
    if (!pools.length) return null;
    var all = pools.join(""), chars = [];
    pools.forEach(function (p) { chars.push(pick(p)); });          // at least one from every chosen set
    while (chars.length < c.len) chars.push(pick(all));
    return { text: shuffle(chars).join(""), bits: c.len * Math.log(all.length) / Math.LN2 };
  }

  function makePassphrase(c) {
    var out = [];
    for (var i = 0; i < c.words; i++) {
      var w = WORDS[randInt(WORDS.length)];
      out.push(c.cap ? w.charAt(0).toUpperCase() + w.slice(1) : w);
    }
    var bits = c.words * Math.log(WORDS.length) / Math.LN2;
    var text = out.join(c.sep);
    if (c.num) { text += (c.sep || "") + randInt(100); bits += Math.log(100) / Math.LN2; }
    return { text: text, bits: bits };
  }

  // ---- Strength display ----
  function crackTime(bits) {
    var secs = Math.pow(2, bits - 1) / 1e10;           // average case at 10 billion guesses per second
    if (secs < 1) return "cracked instantly";
    var units = [["year", 31557600], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
    if (secs / 31557600 > 1e9) return "longer than the age of the universe";
    for (var i = 0; i < units.length; i++) {
      if (secs >= units[i][1]) {
        var n = secs / units[i][1];
        var txt = n >= 1e6 ? n.toExponential(1).replace("e+", " × 10^") : Math.round(n).toLocaleString();
        return "~" + txt + " " + units[i][0] + (Math.round(n) === 1 ? "" : "s") + " to crack";
      }
    }
  }
  function rate(bits) {
    if (bits < 40) return ["Weak", 18, "#f43f5e"];
    if (bits < 60) return ["Fair", 40, "#f59e0b"];
    if (bits < 80) return ["Good", 62, "#84cc16"];
    if (bits < 110) return ["Strong", 84, "#2dd4bf"];
    return ["Excellent", 100, "#22d3ee"];
  }

  function paint(text) {
    var box = $("out");
    box.textContent = "";
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i), s = document.createElement("span");
      if (/[0-9]/.test(ch)) s.className = "n";
      else if (!/[A-Za-z ]/.test(ch)) s.className = "s";
      s.textContent = ch === " " ? "\u00a0" : ch;
      box.appendChild(s);
    }
  }

  function generate() {
    var c = cfg(), r = mode === "pw" ? makePassword(c) : makePassphrase(c);
    $("lenVal").textContent = c.len; $("wordVal").textContent = c.words;
    if (!r) {
      current = ""; $("out").textContent = "Select at least one option";
      $("bar").style.width = "0"; $("label").textContent = "None"; $("bits").textContent = "0 bits"; $("crack").textContent = "";
      return;
    }
    current = r.text; paint(r.text);
    var s = rate(r.bits);
    $("bar").style.width = s[1] + "%"; $("bar").style.background = s[2];
    $("label").textContent = s[0]; $("bits").textContent = Math.round(r.bits) + " bits"; $("crack").textContent = crackTime(r.bits);
    $("msg").textContent = "";
  }

  // ---- Copy ----
  function say(t, err) { var m = $("msg"); m.textContent = t; m.className = "msg" + (err ? " err" : ""); }
  function fallbackCopy(t) {
    var ta = document.createElement("textarea");
    ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta); return ok;
  }
  function copy() {
    if (!current) return;
    function done() { var b = $("copy"); b.textContent = "Copied ✓"; say("Copied to clipboard."); setTimeout(function () { b.textContent = "Copy"; }, 1500); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(current).then(done, function () { fallbackCopy(current) ? done() : say("Couldn’t copy. Select the text and copy it manually.", true); });
    } else { fallbackCopy(current) ? done() : say("Couldn’t copy. Select the text and copy it manually.", true); }
  }

  // ---- Mode switch ----
  function setMode(m) {
    mode = m;
    $("tPw").setAttribute("aria-pressed", m === "pw"); $("tPh").setAttribute("aria-pressed", m === "ph");
    $("pwOpts").hidden = m !== "pw"; $("phOpts").hidden = m !== "ph";
    generate();
  }

  ["len", "up", "lo", "nu", "sy", "am", "words", "cap", "num", "sep"].forEach(function (id) {
    $(id).addEventListener("input", generate);
    $(id).addEventListener("change", generate);
  });
  $("regen").addEventListener("click", generate);
  $("copy").addEventListener("click", copy);
  $("tPw").addEventListener("click", function () { setMode("pw"); });
  $("tPh").addEventListener("click", function () { setMode("ph"); });

  if (!window.crypto || !crypto.getRandomValues) {
    $("out").textContent = "This browser can’t generate secure passwords.";
    $("copy").disabled = true; $("regen").disabled = true;
  } else { generate(); }
})();