// Reusable RPG dialogue engine with custom warm-palette SVG portraits and typewriter reveal.

(() => {
  const CHARS_PER_SEC = 44;

  const PORTRAIT_SVGS = {
    david: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-david" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6e303c"/>
          <stop offset="100%" stop-color="#3c1b23"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="46" fill="url(#bg-david)" stroke="#f1c475" stroke-width="2.5"/>
      <path d="M18 88 C22 68 34 62 48 62 C62 62 74 68 78 88 Z" fill="#f7efd8"/>
      <path d="M22 86 C26 70 36 66 48 66 L36 86 Z" fill="#c65031"/>
      <path d="M40 62 L48 76 L56 62" fill="none" stroke="#d49d3b" stroke-width="3.5" stroke-linecap="round"/>
      <rect x="42" y="54" width="12" height="12" rx="4" fill="#c49470"/>
      <ellipse cx="48" cy="41" rx="15" ry="17" fill="#c99a76"/>
      <path d="M32 37 C32 21 64 21 64 37 C60 31 36 31 32 37 Z" fill="#3a261e"/>
      <path d="M31 35 C34 32 62 32 65 35" fill="none" stroke="#f1c475" stroke-width="4" stroke-linecap="round"/>
      <path d="M62 34 L70 43 L66 46" fill="none" stroke="#f1c475" stroke-width="2.5" stroke-linecap="round"/>
      <circle cx="42" cy="42" r="2.1" fill="#24130f"/>
      <circle cx="54" cy="42" r="2.1" fill="#24130f"/>
      <path d="M38 38 Q42 36 45 38" fill="none" stroke="#3a261e" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M51 38 Q54 36 58 38" fill="none" stroke="#3a261e" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M43 50 Q48 53 53 50" fill="none" stroke="#6b3a2e" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,

    jesse: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-jesse" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#7a4c32"/>
          <stop offset="100%" stop-color="#3a2117"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="46" fill="url(#bg-jesse)" stroke="#e2b561" stroke-width="2.5"/>
      <path d="M16 88 C20 67 34 61 48 61 C62 61 76 67 80 88 Z" fill="#8b5537"/>
      <path d="M34 62 L48 80 L62 62" fill="none" stroke="#e2b561" stroke-width="3" stroke-linecap="round"/>
      <path d="M29 39 C29 19 67 19 67 39 L69 52 L60 54 L60 40 C56 32 40 32 36 40 L36 54 L27 52 Z" fill="#e6d3b3"/>
      <path d="M30 31 C36 27 60 27 66 31" fill="none" stroke="#8b5537" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="48" cy="41" rx="14" ry="16" fill="#ba8967"/>
      <path d="M34 46 C34 62 62 62 62 46 C58 51 38 51 34 46 Z" fill="#d9cfc1"/>
      <circle cx="42" cy="40" r="2" fill="#24130f"/>
      <circle cx="54" cy="40" r="2" fill="#24130f"/>
      <path d="M38 36 Q42 34 45 36" fill="none" stroke="#c7bcb0" stroke-width="2" stroke-linecap="round"/>
      <path d="M51 36 Q54 34 58 36" fill="none" stroke="#c7bcb0" stroke-width="2" stroke-linecap="round"/>
      <path d="M44 49 Q48 51 52 49" fill="none" stroke="#7d5c4c" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`,

    commander: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-cmd" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#35526b"/>
          <stop offset="100%" stop-color="#1d2838"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="46" fill="url(#bg-cmd)" stroke="#5bb0bd" stroke-width="2.5"/>
      <path d="M16 88 C20 67 34 61 48 61 C62 61 76 67 80 88 Z" fill="#324e68"/>
      <path d="M28 65 L68 65 L64 88 L32 88 Z" fill="#8f6c42"/>
      <path d="M30 66 L66 66" stroke="#f1c475" stroke-width="3.5"/>
      <ellipse cx="48" cy="43" rx="14" ry="15" fill="#b98967"/>
      <path d="M31 39 C31 20 65 20 65 39 L67 44 L61 44 L60 35 L36 35 L35 44 L29 44 Z" fill="#c9a566" stroke="#6f5328" stroke-width="1.5"/>
      <path d="M48 16 L48 30" stroke="#f1c475" stroke-width="5" stroke-linecap="round"/>
      <path d="M35 47 C36 60 60 60 61 47 C56 52 40 52 35 47 Z" fill="#3b261e"/>
      <circle cx="42" cy="41" r="2" fill="#24130f"/>
      <circle cx="54" cy="41" r="2" fill="#24130f"/>
      <path d="M38 38 L45 39" stroke="#3b261e" stroke-width="2" stroke-linecap="round"/>
      <path d="M51 39 L58 38" stroke="#3b261e" stroke-width="2" stroke-linecap="round"/>
      <path d="M44 49 L52 49" stroke="#d9b7a2" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`,

    goliath: `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="bg-gol" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6b2525"/>
          <stop offset="100%" stop-color="#2b1214"/>
        </linearGradient>
      </defs>
      <circle cx="48" cy="48" r="46" fill="url(#bg-gol)" stroke="#d94f3c" stroke-width="2.5"/>
      <path d="M10 88 C16 62 30 56 48 56 C66 56 80 62 86 88 Z" fill="#5e4936"/>
      <path d="M22 60 L74 60 L70 88 L26 88 Z" fill="#7c5e3e"/>
      <path d="M22 60 L48 74 L74 60" fill="none" stroke="#d8b263" stroke-width="3.5"/>
      <ellipse cx="48" cy="40" rx="17" ry="17" fill="#9d7356"/>
      <path d="M27 38 C27 16 69 16 69 38 L71 48 L63 48 L62 34 L34 34 L33 48 L25 48 Z" fill="#9e7f4f" stroke="#4d361d" stroke-width="1.8"/>
      <path d="M44 12 C48 8 54 11 58 21 L40 21 Z" fill="#b44332"/>
      <path d="M36 41 L45 43" stroke="#24130f" stroke-width="3" stroke-linecap="round"/>
      <path d="M51 43 L60 41" stroke="#24130f" stroke-width="3" stroke-linecap="round"/>
      <circle cx="41" cy="44" r="2.2" fill="#24130f"/>
      <circle cx="55" cy="44" r="2.2" fill="#24130f"/>
      <path d="M32 49 C34 62 62 62 64 49 C58 53 38 53 32 49 Z" fill="#2e1d17"/>
      <path d="M42 52 Q48 49 54 52" fill="none" stroke="#d9b7a2" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`,
  };

  const STAGE_DIALOGUES = {
    1: {
      intro: [
        {
          speakerId: 'jesse',
          speakerName: 'Jessé',
          side: 'left',
          text: 'Davi, meu filho, leve estes mantimentos e uma mensagem urgente a teus irmãos no acampamento de Israel.',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'Partirei antes do nascer do sol, meu pai. Que o Senhor guie meus passos pelo deserto!',
        },
        {
          speakerId: 'jesse',
          speakerName: 'Jessé',
          side: 'left',
          text: 'Guarde forças junto aos Altares e busque o Oásis no fim do vale: lá há um camelo pronto para a viagem.',
        },
      ],
      outro: [
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'Graças a Deus, alcancei o Oásis! Estas águas refrescam o espírito antes da cavalgada.',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'right',
          text: 'É hora de montar no camelo e cruzar a Cidade Antiga às pressas para avisar o Exército de Israel!',
        },
      ],
    },
    2: {
      intro: [
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'left',
          text: 'O sol já declina sobre as muralhas da Cidade Antiga... Não posso perder tempo!',
        },
        {
          speakerId: 'commander',
          speakerName: 'Mensageiro',
          side: 'right',
          text: 'Cuidado com as barricadas e os arqueiros nas torres! Mantenha o galope, salte as fendas e use sua Funda ou Espada em movimento.',
        },
      ],
      outro: [
        {
          speakerId: 'commander',
          speakerName: 'Comandante',
          side: 'right',
          text: 'Você cruzou a cidade inteira sob ataque! Obrigado por trazer notícias tão urgentes às tendas de Israel.',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'left',
          text: 'Que tumulto é aquele no vale? Quem é esse guerreiro que desafia o exército do Deus vivo?',
        },
        {
          speakerId: 'commander',
          speakerName: 'Comandante',
          side: 'right',
          text: 'É Golias de Gate. Todos os dias ele lança seu desafio no Vale de Elá...',
        },
      ],
    },
    3: {
      intro: [
        {
          speakerId: 'goliath',
          speakerName: 'Golias',
          side: 'right',
          text: 'Eu desafio hoje as fileiras de Israel! Mandem um homem para lutar comigo!',
        },
        {
          speakerId: 'commander',
          speakerName: 'Comandante',
          side: 'right',
          text: 'Davi, sua armadura é pesada demais diante desse gigante. Cuidado com as lanças e a onda de impacto dele!',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'left',
          text: 'Não tema! Use a Pedra Ungida da Funda para atordoar Golias e então avance com a Espada em nome do Senhor!',
        },
      ],
      outro: [
        {
          speakerId: 'commander',
          speakerName: 'Comandante',
          side: 'right',
          text: 'Golias caiu! Todo o Exército de Israel celebra o livramento que o Senhor operou hoje!',
        },
        {
          speakerId: 'david',
          speakerName: 'Davi',
          side: 'left',
          text: 'A batalha sempre foi do Senhor. Que toda a terra saiba que há Deus em Israel!',
        },
      ],
    },
  };

  class DialogueController {
    constructor() {
      this.lines = [];
      this.index = 0;
      this.charCount = 0;
      this.charAccum = 0;
      this.active = false;
      this.lineComplete = false;
      this.onComplete = null;
      this.lastTickChar = -1;
    }

    start(lines, onComplete) {
      this.lines = Array.isArray(lines) ? lines.slice() : [];
      this.index = 0;
      this.charCount = 0;
      this.charAccum = 0;
      this.lineComplete = false;
      this.lastTickChar = -1;
      this.onComplete = typeof onComplete === 'function' ? onComplete : null;
      if (this.lines.length === 0) {
        this.active = false;
        this.emitComplete();
        return;
      }
      this.active = true;
    }

    emitComplete() {
      const cb = this.onComplete;
      this.onComplete = null;
      if (cb) cb();
    }

    tick(dt, reducedMotion = false) {
      if (!this.active || this.lineComplete) return false;
      const line = this.lines[this.index];
      if (!line) return false;

      if (reducedMotion) {
        this.charCount = line.text.length;
        this.lineComplete = true;
        return false;
      }

      const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
      this.charAccum += safeDt * CHARS_PER_SEC;
      const nextCount = Math.min(line.text.length, Math.floor(this.charAccum));
      const typedNewChar = nextCount > this.charCount;
      this.charCount = nextCount;
      if (this.charCount >= line.text.length) {
        this.lineComplete = true;
      }
      return typedNewChar;
    }

    advance() {
      if (!this.active) return 'idle';
      const line = this.lines[this.index];
      if (!line) {
        this.finish();
        return 'complete';
      }

      if (!this.lineComplete) {
        this.charCount = line.text.length;
        this.charAccum = line.text.length;
        this.lineComplete = true;
        return 'completed_line';
      }

      this.index += 1;
      if (this.index >= this.lines.length) {
        this.finish();
        return 'complete';
      }

      this.charCount = 0;
      this.charAccum = 0;
      this.lineComplete = false;
      return 'next_line';
    }

    skip() {
      if (!this.active) return;
      this.finish();
    }

    finish() {
      this.active = false;
      this.lines = [];
      this.index = 0;
      this.charCount = 0;
      this.charAccum = 0;
      this.lineComplete = false;
      this.emitComplete();
    }

    current() {
      if (!this.active || !this.lines[this.index]) {
        return { active: false };
      }
      const line = this.lines[this.index];
      return {
        active: true,
        speakerId: line.speakerId,
        speakerName: line.speakerName,
        side: line.side === 'right' ? 'right' : 'left',
        fullText: line.text,
        visibleText: line.text.slice(0, this.charCount),
        lineComplete: this.lineComplete,
        index: this.index,
        total: this.lines.length,
      };
    }
  }

  const root = (typeof window !== 'undefined' ? window : globalThis);
  root.CaminhoDeserto = root.CaminhoDeserto || {};
  root.CaminhoDeserto.PORTRAIT_SVGS = PORTRAIT_SVGS;
  root.CaminhoDeserto.STAGE_DIALOGUES = STAGE_DIALOGUES;
  root.CaminhoDeserto.DialogueController = DialogueController;
})();
