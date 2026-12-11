const hardware = /\b(AR glasses|VR headsets?|smart glasses|smart eyewear|intelligent eyewear|augmented reality|mixed reality|electric (cars?|vehicles?|trucks?|SUVs?|bikes?|motorcycles?)|EVs?|plug-in hybrid|battery|batteries|robots?|drones?|phones?|smartphones?|foldables?|laptops?|tablets?|monitors?|headsets?|headphones|earbuds|projectors?|smart home|cameras?|routers?|controllers?|handhelds?|keyboards?|GPUs?|graphics cards?|speakers?|soundbars?|TVs?|wearables?|smartwatches?|e-readers?|ereaders?)\b/i;
const shopping = /\b(deals?|discounts?|half off|gift guides?|best gifts|how to|buying guides?|stocking stuffers)\b/i;
const launch = /\b(launch(?:es|ed)?|unveil(?:s|ed)?|introduc(?:es|ed|ing)|debut(?:s|ed)?|announc(?:es|ed|ing)|reveal(?:s|ed)?|hands-on|first look|reviews?|new|prototype|concept|showcase(?:s|d)?)\b/i;
const hasHardware = ({ title, categories }) => hardware.test(`${title} ${categories.join(' ')}`) && !shopping.test(title) && launch.test(title);
const vehicleLaunch = ({ title, url, image }) => image && launch.test(title)
  && /^https:\/\/global\.toyota\/en\/newsroom\/(toyota|lexus)\//.test(url)
  && !/\b(racing|rally|motorsport|production|factory|investment|service|repair|initiative)\b/i.test(title);

export const sectionSources = {
  tech: [
    { id: 'verge-gadgets', name: 'The Verge', tag: 'Gadgets', url: 'https://www.theverge.com/rss/gadgets/index.xml',
      matches: hasHardware },
    { id: 'electrek', name: 'Electrek', tag: 'Electric vehicles', url: 'https://electrek.co/feed/', matches: hasHardware },
    { id: 'uploadvr', name: 'UploadVR', tag: 'AR & VR', url: 'https://www.uploadvr.com/rss/', matches: hasHardware },
    { id: 'engadget', name: 'Engadget', tag: 'Hardware', url: 'https://www.engadget.com/rss.xml', matches: hasHardware },
    { id: 'toyota', name: 'Toyota Global Newsroom', tag: 'Vehicle launch',
      url: 'https://global.toyota/export/en/allnews_rss.xml',
      photo: { origin: 'https://global.toyota', pathPrefix: '/pages/news/images/', credit: 'Toyota' },
      matches: vehicleLaunch }
  ],
  movies: [
    { id: 'variety-film', name: 'Variety', tag: 'Film', url: 'https://variety.com/v/film/feed/' },
    { id: 'deadline-film', name: 'Deadline', tag: 'Film', url: 'https://deadline.com/v/film/feed/' }
  ],
  anime: [
    { id: 'ann', name: 'Anime News Network', tag: 'Anime',
      url: 'https://www.animenewsnetwork.com/news/rss.xml?ann-edition=us',
      matches: item => item.categories.some(tag => /^(anime|animation)$/i.test(tag)) },
    { id: 'crunchyroll', name: 'Crunchyroll News', tag: 'Anime',
      url: 'https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss',
      matches: item => !/\b(game awards|game vault|video games?|dlc)\b/i.test(item.title) || /\banime\b/i.test(item.title) }
  ]
};
