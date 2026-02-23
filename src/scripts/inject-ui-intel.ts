import { intelligenceDB } from "../intelligence-scanner.js";

const timestamp = Date.now();

const uiUxMasterclassEntries = [
  {
    id: `uiux-workflow-${timestamp}`,
    categoryId: "web-ui-design",
    title: "The Ultimate UI/UX Workflow & Component Sourcing Strategy",
    content: `
      1. Browse Awwwards, Lapa Ninja, Unsection, and Dribbble (Web UI tag) to spot macro-layouts, user flows, and modern visual effects.
      2. Source specific coded elements (buttons, loaders, cards, nav effects) directly from Uiverse or CodeMyUI for plug-and-play HTML/CSS.
      3. For complex behaviors like parallax, scroll animations, 3D Canvas, and advanced grids, adopt Awesome React Components, Shadcn UI, MagicUI, or Eldora UI.
      4. Study established team interface architectures using The Component Gallery and Material Design 3.
    `,
    source: "User Masterclass Directive",
    timestamp,
    relevanceScore: 1.0,
    tags: ["ui", "ux", "workflow", "uiverse", "awwwards", "shadcn", "lapa-ninja"],
    actionable: true,
    actionSuggestion: "Always use Uiverse, Shadcn, or MagicUI style inspirations when generating code or A2UI JSON payloads."
  },
  {
    id: `uiux-trends-${timestamp}`,
    categoryId: "web-ui-design",
    title: "Top 30 UI/UX Patterns & Trends to Memorize (Awwwards & Uiverse)",
    content: `
      Top UX/UI Trends and Effects to constantly pull inspiration from:
      1. Glassmorphism: Backdrop-filter blurs with semi-transparent white/dark surfaces.
      2. Bento Box Layouts: Assorted asymmetrical grid cards for dashboard widgets.
      3. Neumorphism / Soft UI: Extremely subtle inner and outer shadows to mimic physical extrusion.
      4. Glow & Light Leaks: Radial gradients placed behind elements for an ambient lighting effect.
      5. Magnetic Buttons: Elements that slightly pull towards the cursor on hover.
      6. Animated Gradient Borders: Using conic-gradient and spin animations around card borders.
      7. Dark Mode by Default: Deep space backgrounds (#0d0d1a) with high-contrast accent colors (#ff1493).
      8. Scroll-Driven Animations: Elements fading, translating, or scaling strictly bound to scroll progress.
      9. Marquee Text: Infinite scrolling text bands for decorative typography.
      10. Sticky Headers with Blur: Navbars that become slightly translucent and blurred when scrolling.
      11. Micro-interactions: Spring-based easing (wobbly, snappy) instead of linear CSS transitions.
      12. Skeleton Loaders: Shimmering placeholder blocks instead of spinning wheels.
      13. Noise Textures: Very faint SVG noise overlaid on backgrounds to add tactile depth.
      14. Floating Action Buttons (FAB): With prominent drop shadows and pulse animations.
      15. Text Gradients: Applying background-clip: text to headings with vibrant HSL shifts.
      16. Morphing SVG Shapes: Organic blobs that slowly animate in the background.
      17. Complex Hover States: Cards that reveal content by sliding text up while dimming the background image.
      18. Interactive Cursors: Custom cursor trackers with trailing dots or expanded circles over clickable areas.
      19. Parallax Scrolling: Background layers moving slower than foreground elements.
      20. Typographic Brutalism: Massive, high-contrast, non-traditional typography.
      21. Overlapping Abstract Cards: Cards staggered in a Z-axis stack that fan out on hover.
      22. Cinematic Hero Headers: Full viewport headers featuring ambient rich-media backgrounds and massive type.
      23. Contextual Tooltips: Smoothly fading tooltips positioned algorithmically.
      24. Loading Spinners replaced by Morphing Logos.
      25. Minimalist Monochrome Outlines with sudden bursts of vibrant color on interaction.
      26. 3D Tilt Cards (Vanilla-tilt.js effect): Cards reacting to mouse coordinates with glare gradients.
      27. Seamless Page Transitions (SPA routing with Framer Motion).
      28. Spotlight Effect: A radial gradient mask that follows the user's cursor inside a card.
      29. Command Palettes: (Cmd+K) interfaces for rapid, keyboard-centric navigation.
      30. Dynamic Adaptive Theming: UI that extracts colors from user-uploaded images or avatars to tint the interface.
    `,
    source: "UI/UX Memorization Module",
    timestamp,
    relevanceScore: 1.0,
    tags: ["ui", "trends", "effects", "glassmorphism", "bento-box", "animations"],
    actionable: true,
    actionSuggestion: "Implement Bento Box layouts, glassmorphism, or magnetic hover states when building new ZeroGravityClaw tools."
  }
];

uiUxMasterclassEntries.forEach(entry => intelligenceDB.addEntry(entry));

console.log("Successfully injected UI/UX Masterclass into Intelligence DB.");
