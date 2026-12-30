// Reusable RPG dialogue engine with Chibi Anime 2D Cel-Shaded SVG portraits
// and faithful 1 Samuel 16-17 script (including King Saul armor refusal!).

(() => {
  const CHARS_PER_SEC = 46;

  const PORTRAIT_SVGS = {
    david: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-david" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5a8eb8"/>
          <stop offset="100%" stop-color="#2c4f6b"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="45" fill="url(#bg-david)" stroke="#f2c769" stroke-width="3"/>
      <path d="M16 90 C20 69 34 64 48 64 C62 64 76 69 80 90 Z" fill="#f7efd8" stroke="#24130f" stroke-width="2.4"/>
      <path d="M18 89 C23 72 34 67 48 67 L34 89 Z" fill="#c64b33" stroke="#24130f" stroke-width="2"/>
      <path d="M36 65 L48 80 L60 65" fill="none" stroke="#2d7b99" stroke-width="4" stroke-linecap="round"/>
      <path d="M40 64 L48 74 L56 64" fill="none" stroke="#f2c769" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="48" cy="44" rx="22" ry="20" fill="#f0c49b" stroke="#24130f" stroke-width="2.5"/>
      <ellipse cx="33" cy="49" rx="4.5" ry="2.5" fill="rgba(218,92,74,0.34)"/>
      <ellipse cx="63" cy="49" rx="4.5" ry="2.5" fill="rgba(218,92,74,0.34)"/>
      <path d="M24 44 C22 18 74 16 72 44 L66 36 L58 40 L50 32 L41 40 L33 34 Z" fill="#5c3222" stroke="#24130f" stroke-width="2.4" stroke-linejoin="round"/>
      <ellipse cx="44" cy="27" rx="12" ry="3.8" fill="#8b5238"/>
      <path d="M26 35 Q48 28 70 35" fill="none" stroke="#24130f" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M26 35 Q48 28 70 35" fill="none" stroke="#f2c769" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M68 35 L78 44 L73 48" fill="none" stroke="#f2c769" stroke-width="2.8" stroke-linecap="round"/>
      <ellipse cx="39" cy="46" rx="5.2" ry="6.2" fill="#fff9ee" stroke="#24130f" stroke-width="2"/>
      <ellipse cx="40" cy="47" rx="3.2" ry="4.2" fill="#4c2c1a"/>
      <circle cx="38.2" cy="44.2" r="1.8" fill="#ffffff"/>
      <ellipse cx="57" cy="46" rx="5.2" ry="6.2" fill="#fff9ee" stroke="#24130f" stroke-width="2"/>
      <ellipse cx="56" cy="47" rx="3.2" ry="4.2" fill="#4c2c1a"/>
      <circle cx="54.2" cy="44.2" r="1.8" fill="#ffffff"/>
      <path d="M43 56 Q48 60 53 56" fill="none" stroke="#6b3224" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,

    jesse: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-jesse" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8b603d"/>
          <stop offset="100%" stop-color="#3e2618"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="45" fill="url(#bg-jesse)" stroke="#e2b561" stroke-width="3"/>
      <path d="M16 90 C20 68 34 62 48 62 C62 62 76 68 80 90 Z" fill="#7c4c2f" stroke="#24130f" stroke-width="2.4"/>
      <path d="M32 63 L48 82 L64 63" fill="none" stroke="#f2c769" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M24 44 C24 18 72 18 72 44 L75 59 L64 61 L64 42 C58 32 38 32 32 42 L32 61 L21 59 Z" fill="#efe2c4" stroke="#24130f" stroke-width="2.4"/>
      <path d="M26 30 Q48 24 70 30" fill="none" stroke="#6b3a24" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="48" cy="44" rx="20" ry="18" fill="#dfb088" stroke="#24130f" stroke-width="2.4"/>
      <path d="M29 48 C30 68 66 68 67 48 C61 55 35 55 29 48 Z" fill="#e5dfd3" stroke="#24130f" stroke-width="2"/>
      <ellipse cx="40" cy="43" rx="4.4" ry="4.8" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="40" cy="44" r="2.6" fill="#3a261e"/>
      <circle cx="38.8" cy="42.4" r="1.2" fill="#ffffff"/>
      <ellipse cx="56" cy="43" rx="4.4" ry="4.8" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="56" cy="44" r="2.6" fill="#3a261e"/>
      <circle cx="54.8" cy="42.4" r="1.2" fill="#ffffff"/>
      <path d="M44 53 Q48 56 52 53" fill="none" stroke="#6b3224" stroke-width="2" stroke-linecap="round"/>
    </svg>`,

    saul: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-saul" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5c3663"/>
          <stop offset="100%" stop-color="#27172e"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="45" fill="url(#bg-saul)" stroke="#f2c769" stroke-width="3"/>
      <path d="M14 90 C18 66 32 61 48 61 C64 61 78 66 82 90 Z" fill="#6b2d4f" stroke="#24130f" stroke-width="2.4"/>
      <path d="M26 65 L70 65 L66 90 L30 90 Z" fill="#c49a52" stroke="#24130f" stroke-width="2.2"/>
      <ellipse cx="48" cy="46" rx="20" ry="18" fill="#d9a682" stroke="#24130f" stroke-width="2.4"/>
      <path d="M30 48 C32 67 64 67 66 48 C60 55 36 55 30 48 Z" fill="#36221a" stroke="#24130f" stroke-width="2"/>
      <path d="M28 33 L32 18 L41 26 L48 14 L55 26 L64 18 L68 33 Z" fill="#f2c769" stroke="#24130f" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="48" cy="24" r="3" fill="#3d8cb8" stroke="#24130f" stroke-width="1.4"/>
      <ellipse cx="40" cy="44" rx="4.5" ry="5" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="40" cy="45" r="2.7" fill="#3b261e"/>
      <circle cx="38.8" cy="43.2" r="1.3" fill="#ffffff"/>
      <ellipse cx="56" cy="44" rx="4.5" ry="5" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="56" cy="45" r="2.7" fill="#3b261e"/>
      <circle cx="54.8" cy="43.2" r="1.3" fill="#ffffff"/>
      <path d="M34 38 L44 40" stroke="#24130f" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M52 40 L62 38" stroke="#24130f" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M43 54 L53 54" stroke="#d9b7a2" stroke-width="2" stroke-linecap="round"/>
    </svg>`,

    commander: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-cmd" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#356182"/>
          <stop offset="100%" stop-color="#1d2f42"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="45" fill="url(#bg-cmd)" stroke="#6bc5d6" stroke-width="3"/>
      <path d="M16 90 C20 68 34 62 48 62 C62 62 76 68 80 90 Z" fill="#2d5a7a" stroke="#24130f" stroke-width="2.4"/>
      <path d="M28 66 L68 66 L64 90 L32 90 Z" fill="#b48a4f" stroke="#24130f" stroke-width="2.2"/>
      <ellipse cx="48" cy="45" rx="20" ry="18" fill="#d9a682" stroke="#24130f" stroke-width="2.4"/>
      <path d="M26 42 C26 18 70 18 70 42 L72 47 L63 47 L61 34 L35 34 L33 47 L24 47 Z" fill="#c9a566" stroke="#24130f" stroke-width="2.4"/>
      <path d="M48 12 L48 29" stroke="#f2c769" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="40" cy="44" rx="4.6" ry="5" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="40" cy="45" r="2.6" fill="#2d4c66"/>
      <circle cx="38.8" cy="43.2" r="1.2" fill="#ffffff"/>
      <ellipse cx="56" cy="44" rx="4.6" ry="5" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="56" cy="45" r="2.6" fill="#2d4c66"/>
      <circle cx="54.8" cy="43.2" r="1.2" fill="#ffffff"/>
      <path d="M44 54 Q48 56 52 54" fill="none" stroke="#6b3224" stroke-width="2" stroke-linecap="round"/>
    </svg>`,

    goliath: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-gol" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#852b26"/>
          <stop offset="100%" stop-color="#2c1112"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="45" fill="url(#bg-gol)" stroke="#e0533c" stroke-width="3"/>
      <path d="M10 90 C16 64 30 58 48 58 C66 58 80 64 86 90 Z" fill="#6b4e34" stroke="#24130f" stroke-width="2.6"/>
      <path d="M20 62 L76 62 L72 90 L24 90 Z" fill="#a88148" stroke="#24130f" stroke-width="2.4"/>
      <ellipse cx="48" cy="43" rx="22" ry="19" fill="#c48f6b" stroke="#24130f" stroke-width="2.6"/>
      <path d="M24 41 C24 16 72 16 72 41 L74 47 L62 47 L60 31 L36 31 L34 47 L22 47 Z" fill="#a88148" stroke="#24130f" stroke-width="2.6"/>
      <path d="M42 10 Q48 4 62 20 L38 22 Z" fill="#c43f31" stroke="#24130f" stroke-width="2"/>
      <path d="M29 48 C31 66 65 66 67 48 C60 55 36 55 29 48 Z" fill="#2e1d17" stroke="#24130f" stroke-width="2"/>
      <ellipse cx="39" cy="42" rx="5" ry="4.4" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="40" cy="43" r="2.6" fill="#b83226"/>
      <ellipse cx="57" cy="42" rx="5" ry="4.4" fill="#fff9ee" stroke="#24130f" stroke-width="1.8"/>
      <circle cx="56" cy="43" r="2.6" fill="#b83226"/>
      <path d="M33 36 L44 40" stroke="#24130f" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M52 40 L63 36" stroke="#24130f" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M41 53 Q48 49 55 53" fill="none" stroke="#d9b7a2" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
  };

  const STAGE_DIALOGUES = {
    1: {
      intro: [
        {
          speakerId: 'jesse',
          speakerName: 'Jessé',
          side: 'left',
          text: 'Davi, filho meu, o rebanho está nos campos altos de Belém. Leve seu cajado e sua funda para guardar as ovelhas.',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'O Senhor é o meu pastor! Cuidarei de cada ovelha, mesmo que surjam salteadores, o urso ou o leão.',
        },
      ],
      outro: [
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'O Senhor me livrou das garras do urso e do leão! O rebanho está em paz junto às águas.',
        },
        {
          speakerId: 'jesse',
          speakerName: 'Jessé',
          side: 'left',
          text: 'Agora leve este pão e notícias urgentes aos teus irmãos no acampamento de Israel. O camelo já está pronto!',
        },
      ],
    },
    2: {
      intro: [
        {
          speakerId: 'jesse',
          speakerName: 'Jessé',
          side: 'left',
          text: 'A estrada até o vale tem desfiladeiros e emboscadas. Não pare o galope e salte as barricadas!',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'Chegarei ao acampamento antes do pôr do sol! Minha funda está pronta mesmo em movimento.',
        },
      ],
      outro: [
        {
          speakerId: 'commander',
          speakerName: 'Comandante',
          side: 'right',
          text: 'Davi! Você cruzou o desfiladeiro sob cerco! O exército de Israel precisa de coragem.',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'left',
          text: 'Ouço um desafio vindo do vale... Quem é esse filisteu para afrontar os exércitos do Deus vivo?',
        },
      ],
    },
    3: {
      intro: [
        {
          speakerId: 'saul',
          speakerName: 'Rei Saul',
          side: 'left',
          text: 'Tome a minha armadura de bronze, meu elmo e a minha espada para enfrentar o gigante de Gate.',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'Não posso andar com isto, pois não estou acostumado. Vou apenas com meu cajado, minha funda e cinco pedras lisas do riacho!',
        },
        {
          speakerId: 'goliath',
          speakerName: 'Golias de Gate',
          side: 'left',
          text: 'Sou eu um cão para vires contra mim com paus? Dê-me o seu melhor, menino de Belém!',
        },
      ],
      outro: [
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'A batalha é do Senhor! A pedra lisa venceu o gigante, e toda a terra saberá que há Deus em Israel.',
        },
        {
          speakerId: 'commander',
          speakerName: 'Comandante',
          side: 'left',
          text: 'O campeão caiu! A Espada conquistada está contigo — erga-se como herói de Israel!',
        },
      ],
    },
  };

  class DialogueController {
    constructor() {
      this.active = false;
      this.lines = [];
      this.index = 0;
      this.revealed = 0;
      this.onComplete = null;
    }

    start(lines, onComplete) {
      if (!Array.isArray(lines) || lines.length === 0) {
        this.active = false;
        this.lines = [];
        this.index = 0;
        this.revealed = 0;
        this.onComplete = null;
        if (typeof onComplete === 'function') onComplete();
        return;
      }
      this.active = true;
      this.lines = lines;
      this.index = 0;
      this.revealed = 0;
      this.onComplete = typeof onComplete === 'function' ? onComplete : null;
    }

    currentLine() {
      if (!this.active || this.index >= this.lines.length) return null;
      return this.lines[this.index];
    }

    isLineComplete() {
      const line = this.currentLine();
      if (!line) return true;
      return this.revealed >= line.text.length;
    }

    visibleText() {
      const line = this.currentLine();
      if (!line) return '';
      return line.text.slice(0, Math.floor(this.revealed));
    }

    tick(dt) {
      const line = this.currentLine();
      if (!line || this.revealed >= line.text.length) return;
      this.revealed = Math.min(line.text.length, this.revealed + CHARS_PER_SEC * Math.max(0, dt));
    }

    advance() {
      if (!this.active) return false;
      const line = this.currentLine();
      if (!line) return this.finish();
      if (this.revealed < line.text.length) {
        this.revealed = line.text.length;
        return false;
      }
      this.index += 1;
      if (this.index >= this.lines.length) {
        return this.finish();
      }
      this.revealed = 0;
      return false;
    }

    skip() {
      if (!this.active) return false;
      return this.finish();
    }

    finish() {
      const cb = this.onComplete;
      this.active = false;
      this.lines = [];
      this.index = 0;
      this.revealed = 0;
      this.onComplete = null;
      if (cb) cb();
      return true;
    }
  }

  const root = typeof window !== 'undefined' ? window : globalThis;
  root.CaminhoDeserto = root.CaminhoDeserto || {};
  root.CaminhoDeserto.PORTRAIT_SVGS = PORTRAIT_SVGS;
  root.CaminhoDeserto.STAGE_DIALOGUES = STAGE_DIALOGUES;
  root.CaminhoDeserto.DialogueController = DialogueController;
})();
