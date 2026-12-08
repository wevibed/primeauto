// The only file you edit to change the business details shown on the site.
window.SITE = {
  name: 'Prime Auto Zimbabwe',          // placeholder brand, replace with the dealer's name
  shortName: 'Prime Auto',              // big wordmark in the footer
  featuredId: 'demo-gtr',               // car shown in the hero. If missing, the dearest available car is used
  tagline: 'New and used vehicles, Harare',
  whatsapp: '',                         // digits only with country code, e.g. 263771234567. Empty = chat opens without a number
  phoneDisplay: '[YOUR NUMBER]',
  address: '[YOUR ADDRESS], Harare',
  hours: '[YOUR HOURS]',
  facebook: '',                         // full page link, e.g. https://www.facebook.com/yourpage (optional)
  financeRate: 0.12,                    // example yearly flat rate for the payment calculator. Set the dealer's real terms.
  showDemoBar: false,                   // true shows the yellow "demo preview" strip at the top
  demoMode: true                        // true: shows a "demo preview" strip and, if the database is not connected, the sample cars
                                        // in /demo/cars.json. Set to false before the dealer goes live.
};
