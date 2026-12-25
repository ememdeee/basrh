export const email = 'basurah@basrh.com';

export const projects = [
  { id: 'harinesia', name: 'Harinesia', alt: 'Harinesia sales page', url: 'https://harinesia.id/panduan/', label: 'harinesia.id/panduan', stack: 'Static HTML from JSON, Umami analytics',
    text: 'The sales page for the course I run next to my explainer channel, which has about 51,000 followers. I designed it, wrote it and built it.' },
  { id: 'quiz', name: 'Quiz', alt: 'Quiz home page: Make a quiz people actually finish', url: 'https://quiz.basrh.com/', label: 'quiz.basrh.com', stack: 'Next.js, Supabase, Playwright',
    text: 'A quiz builder that shows you which page makes people quit. I scoped it, designed it and built it alone.' },
  { id: 'falafel', name: 'Falafel Fresh', alt: 'Falafel Fresh home page: Real food. Made fresh. Every order.', url: 'https://falafelfresh.com/', label: 'falafelfresh.com', stack: 'WordPress, Elementor Pro, Google Tag Manager',
    text: 'A Lebanese kitchen in Carson City, Nevada, with menu and catering pages. Someone else designed it, I did the front end.' },
  { id: 'sbenrc', name: 'SBEnrc', alt: 'SBEnrc home page: Building a safer, smarter and more productive industry', url: 'https://sbenrc.com.au/', label: 'sbenrc.com.au', stack: 'WordPress, ACF, custom post types',
    text: 'Research library for Australia’s Sustainable Built Environment National Research Centre. I built the front end so the team can edit content without touching the layout.' },
  { id: 'byk', name: 'Be Your Kind', alt: 'Be Your Kind home page: Where Personalized Aesthetics Meets Integrative Wellness', url: 'https://beyourkind.com/', label: 'beyourkind.com', stack: 'WordPress, Gutenberg, ACF blocks',
    text: 'A wellness clinic and med spa in Edina, Minnesota. I built the front end from custom Gutenberg blocks, to someone else’s design.' },
];

// Out of 100 visits to the Harinesia page, how many got this far
export const funnel: [number, string][] = [
  [100, 'started scrolling'], [82, 'saw the example videos'], [42, 'saw how a video is put together'], [27, 'saw what’s in the course'], [22, 'saw the lesson plan'],
  [18, 'saw who it’s for'], [15, 'read about me'], [13, 'reached the price'], [11, 'reached the questions'],
];

export const clocks = [
  { place: 'My desk', tz: 'Asia/Jakarta' },
  { place: 'Perth', tz: 'Australia/Perth' },
  { place: 'Arizona', tz: 'America/Phoenix' },
];

export const speed = [
  { from: 30, to: 90, text: 'Newsletter platform rebuild for Zona Media Indonesia.' },
  { from: 72, to: 95, text: 'Homepage at a digital marketing agency, where I led the front end.' },
];

export const jobs = [
  { name: 'Clue', when: '2025 to now', where: 'South Perth, Australia, remote', text: 'Front-end engineer. More than 10 custom WordPress themes and 20 HubSpot modules, with load times cut by up to half.' },
  { name: 'Digital Marketing Agency', when: '2023 to May 2025', where: 'Canada, remote', text: 'Front-end engineer and team leader. I led the front end on more than 30 WordPress sites.' },
  { name: 'Desk Team 360', when: '2022 to Nov 2023', where: 'Gilbert, United States, remote', text: 'Front-end engineer and team leader. A team of five, more than eight projects, 95% delivered on time.' },
  { name: 'Ma Chung University', when: '2022', where: 'Malang, Indonesia', text: 'My thesis: a progressive web app with facial recognition and liveness detection.' },
  { name: 'Girisa Technology', when: '2021', where: 'Malang, Indonesia', text: 'Full-stack intern. An attendance system that checks GPS location, with pages that load 60% faster.' },
  { name: 'Zona Media Indonesia', when: '2021', where: 'Malang, Indonesia', text: 'Front-end engineer. I rebuilt the newsletter platform.' },
];

export const tools = ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Supabase', 'WordPress', 'ACF', 'HubSpot', 'Shopify', 'GSAP', 'Playwright'];

export const steps = [
  { name: 'Brief', text: 'We talk. I ask the annoying questions early.' },
  { name: 'Build', text: 'You get a live staging link, not a pile of screenshots.' },
  { name: 'Ship', text: 'It goes live with tracking set up and speed checked.' },
  { name: 'Support', text: 'I stick around after launch. No ghosting.' },
];
