// Pages for the jury and for us ("Under the hood": how we use CREEM, Keenable, Verda, and the usage tracker).
// Set HIDE_UNDER_THE_HOOD=1 in the server env when we publish: the menu disappears and the pages answer 404.
export const showUnderTheHood = () => process.env.HIDE_UNDER_THE_HOOD !== "1";

export const REPO = "https://github.com/TommyMaggi/tagliatelle-nordic/blob/main";
