// The story as shown on the site. The owner can replace it from the admin settings. "## " starts a heading, "> " a large line.
export const STORY = {
  he: {
    title: 'התחלנו ממנגל', lead: 'לפני שהייתה חנות, היו פחמים, מלקחיים ועוד בסיס להגיע אליו.',
    home: 'שלוש שנים אנחנו, אנשי ארגון ״ביחד מנצחים״, מסתובבים בין מאות בסיסי צה״ל עם ערבי מנגל, ציוד, ביגוד ותרומות ענק. החלטנו להביא המון סחורה וספקים מכל הגוונים, עם כל מה שחיילים צריכים, במחירי רצפה.',
    text: `שלוש שנים אנחנו, אנשי ארגון ״ביחד מנצחים״, מסתובבים בין בסיסי צה״ל. היינו במאות בסיסים, עם ערבי מנגל מפנקים, ציוד, ביגוד ותרומות ענק.

ליד הפחמים, לשעה אחת, לא מדברים על המשימה הבאה. יושבים, אוכלים וצוחקים. ושם גם שומעים מה באמת חסר: בוקסר נקי, חולצה נעימה, גרביים יבשות.

> תרומה נגמרת. הצורך לא.

אז החלטנו להביא המון סחורה וספקים מכל הגוונים, עם כל מה שחיילים צריכים, במחירי רצפה. בלי לחכות לתרומה הבאה: בוחרים, וזה בדרך אליכם.

אתם שומרים עלינו. אנחנו כאן כדי לדאוג לכם, גם בדברים הקטנים שעושים את היום.` },
  en: {
    title: 'It started with a grill', lead: 'Before there was a shop, there were coals, a pair of tongs and one more base to reach.',
    home: 'For three years we, the people of the Beyachad Menatzchim organization, have been going round hundreds of IDF bases with barbecue nights, gear, clothing and huge donations. We decided to bring in a lot of stock and suppliers of every kind, with everything soldiers need, at rock-bottom prices.',
    text: `For three years we, the people of Beyachad Menatzchim ("Together We Win"), have been going round IDF bases. Hundreds of them, with generous barbecue nights, gear, clothing and huge donations.

By the coals, for one hour, nobody talks about the next task. People sit, eat and laugh. It is also where you hear what is really missing: clean boxers, a soft shirt, dry socks.

> A donation runs out. The need does not.

So we decided to bring in a lot of stock and suppliers of every kind, with everything soldiers need, at rock-bottom prices. No waiting for the next donation: choose, and it is on its way to you.

You look after us. We are here to look after you, down to the small things that make the day.` } };
export const blocks = t => t.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => b.startsWith('## ') ? ['h', b.slice(3)] : b.startsWith('> ') ? ['q', b.slice(2)] : ['p', b]);
