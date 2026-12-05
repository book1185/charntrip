import { randomInt } from "node:crypto";
import type { Locale } from "./locale";

type LocalizedText = Record<Locale, string>;

export type TravelDestination = {
  id: string;
  name: LocalizedText;
  country: LocalizedText;
  description: LocalizedText;
  image: string;
  currencyCode: string;
  stops: [string, string, string];
};

const countryNamesTh: Record<string, string> = {
  Japan: "ญี่ปุ่น",
  Thailand: "ไทย",
  Laos: "ลาว",
  Vietnam: "เวียดนาม",
  Indonesia: "อินโดนีเซีย",
  Singapore: "สิงคโปร์",
  Malaysia: "มาเลเซีย",
  "South Korea": "เกาหลีใต้",
  Taiwan: "ไต้หวัน",
  China: "จีน",
  Philippines: "ฟิลิปปินส์",
  France: "ฝรั่งเศส",
  Italy: "อิตาลี",
  Spain: "สเปน",
  Portugal: "โปรตุเกส",
  Netherlands: "เนเธอร์แลนด์",
  Switzerland: "สวิตเซอร์แลนด์",
  Greece: "กรีซ",
  Turkey: "ตุรกี",
  Morocco: "โมร็อกโก",
  Egypt: "อียิปต์",
  "South Africa": "แอฟริกาใต้",
  "United States": "สหรัฐอเมริกา",
  Canada: "แคนาดา",
  Mexico: "เม็กซิโก",
  Australia: "ออสเตรเลีย",
  "New Zealand": "นิวซีแลนด์",
  "Czech Republic": "เช็ก",
  Iceland: "ไอซ์แลนด์",
};

const countryCurrencies: Record<string, string> = {
  Japan: "JPY",
  Thailand: "THB",
  Portugal: "EUR",
  Laos: "LAK",
  Vietnam: "VND",
  Indonesia: "IDR",
  Singapore: "SGD",
  Malaysia: "MYR",
  "South Korea": "KRW",
  Taiwan: "TWD",
  China: "CNY",
  Philippines: "PHP",
  France: "EUR",
  Italy: "EUR",
  Spain: "EUR",
  Netherlands: "EUR",
  Switzerland: "CHF",
  Greece: "EUR",
  Turkey: "TRY",
  Morocco: "MAD",
  Egypt: "EGP",
  "South Africa": "ZAR",
  "United States": "USD",
  Canada: "CAD",
  Mexico: "MXN",
  Australia: "AUD",
  "New Zealand": "NZD",
  "Czech Republic": "CZK",
  Iceland: "ISK",
};

function destination(
  id: string,
  nameEn: string,
  nameTh: string,
  countryEn: string,
  descriptionEn: string,
  descriptionTh: string,
  stops: [string, string, string],
  currencyCode?: string,
): TravelDestination {
  return {
    id,
    name: { en: nameEn, th: nameTh },
    country: { en: countryEn, th: countryNamesTh[countryEn] },
    description: { en: descriptionEn, th: descriptionTh },
    image: `/destinations/${id}.webp`,
    currencyCode: currencyCode ?? countryCurrencies[countryEn] ?? "USD",
    stops,
  };
}

export const travelDestinations: TravelDestination[] = [
  destination("kamakura", "Kamakura", "คามาคุระ", "Japan", "Coastal temples, small cafes, and an easy day by the sea.", "เดินชมวัดริมทะเล แวะคาเฟ่เล็ก ๆ และเที่ยวสบาย ๆ ตลอดวัน", ["Hasedera Temple", "Komachi Street", "Yuigahama Beach"]),
  destination("kyoto", "Kyoto", "เกียวโต", "Japan", "Wooden lanes, garden temples, and seasonal color.", "ตรอกไม้ วัดที่มีสวนร่มรื่น และสีสันสวย ๆ ในแต่ละฤดู", ["Fushimi Inari", "Nishiki Market", "Kiyomizu-dera"]),
  destination("bangkok", "Bangkok", "กรุงเทพฯ", "Thailand", "Riverside temples, street food, and late-night markets.", "วัดริมแม่น้ำ อาหารริมทาง และตลาดที่คึกคักยามค่ำ", ["Wat Arun", "Grand Palace", "Yaowarat"]),
  destination("lisbon", "Lisbon", "ลิสบอน", "Portugal", "Hillside trams, tiled lanes, and pastel de nata breaks.", "รถรางบนเนิน ถนนปูกระเบื้อง และแวะชิมพาสเตลเดนาตา", ["Alfama", "Belém Tower", "Time Out Market"]),
  destination("tokyo", "Tokyo", "โตเกียว", "Japan", "Move from neon streets to quiet gardens, one neighborhood at a time.", "เปลี่ยนบรรยากาศจากย่านแสงสีไปสู่สวนเงียบ ๆ ในแต่ละย่าน", ["Asakusa", "Shibuya Crossing", "Meiji Jingu"]),
  destination("osaka", "Osaka", "โอซาก้า", "Japan", "Street food, lively arcades, and a spacious castle park.", "อิ่มกับอาหารริมทาง เดินเล่นย่านร้านค้า และพักในสวนปราสาท", ["Osaka Castle", "Dotonbori", "Kuromon Market"]),
  destination("kanazawa", "Kanazawa", "คานาซาวะ", "Japan", "Samurai-era lanes, craft shops, and a garden walk.", "ตรอกเก่าแก่ ร้านงานฝีมือ และสวนญี่ปุ่นสำหรับเดินเล่น", ["Kenrokuen", "Higashi Chaya", "Omicho Market"]),
  destination("hakone", "Hakone", "ฮาโกเนะ", "Japan", "Forest hot springs and wide views across Lake Ashi.", "ออนเซ็นท่ามกลางป่าและวิวกว้างของทะเลสาบอาชิ", ["Lake Ashi", "Hakone Shrine", "Open-Air Museum"]),
  destination("nara", "Nara", "นารา", "Japan", "Temple paths and a slow afternoon among the deer.", "เดินชมวัดและใช้เวลายามบ่ายอย่างสบาย ๆ ท่ามกลางกวาง", ["Todai-ji", "Nara Park", "Kasuga Taisha"]),
  destination("takayama", "Takayama", "ทาคายามะ", "Japan", "Mountain-town streets, morning markets, and Hida craft.", "ถนนในเมืองภูเขา ตลาดเช้า และงานฝีมือจากฮิดะ", ["Sanmachi Suji", "Miyagawa Market", "Takayama Jinya"]),
  destination("okinawa", "Okinawa", "โอกินาวะ", "Japan", "Island beaches, coral-blue water, and Ryukyu heritage.", "ชายหาด น้ำทะเลสีฟ้าใส และเรื่องราววัฒนธรรมริวกิว", ["Shurijo Castle", "Kokusai Street", "Sunset Beach"]),
  destination("sapporo", "Sapporo", "ซัปโปโร", "Japan", "Local food, open parks, and hills on the city horizon.", "อาหารท้องถิ่น สวนกว้าง และแนวเนินเขาบนขอบฟ้าเมือง", ["Odori Park", "Nijo Market", "Mount Moiwa"]),
  destination("chiang-mai", "Chiang Mai", "เชียงใหม่", "Thailand", "Old-city temples, northern food, and mountain air.", "วัดในเมืองเก่า อาหารเหนือ และอากาศสบายจากขุนเขา", ["Wat Chedi Luang", "Warorot Market", "Doi Suthep"]),
  destination("phuket", "Phuket", "ภูเก็ต", "Thailand", "Sandy coves, scenic drives, and a colorful old town.", "อ่าวทรายสวย เส้นทางชมวิว และย่านเมืองเก่าสีสันสดใส", ["Old Phuket Town", "Promthep Cape", "Kata Beach"]),
  destination("krabi", "Krabi", "กระบี่", "Thailand", "Limestone cliffs, longtail boats, and clear water.", "หน้าผาหินปูน เรือหางยาว และน้ำทะเลใส", ["Railay Beach", "Ao Nang", "Tiger Cave Temple"]),
  destination("chiang-rai", "Chiang Rai", "เชียงราย", "Thailand", "Contemporary temples and a relaxed northern pace.", "ชมวัดร่วมสมัยและเที่ยวเชียงเหนือแบบไม่เร่งรีบ", ["White Temple", "Blue Temple", "Chiang Rai Night Bazaar"]),
  destination("luang-prabang", "Luang Prabang", "หลวงพระบาง", "Laos", "Mekong mornings, gilded temples, and leafy old streets.", "เช้าเงียบสงบริมโขง วัดสีทอง และถนนเก่าร่มรื่น", ["Mount Phousi", "Wat Xieng Thong", "Mekong Waterfront"]),
  destination("hanoi", "Hanoi", "ฮานอย", "Vietnam", "Lakefront walks, old-quarter food, and French-era streets.", "เดินเล่นริมทะเลสาบ ชิมอาหารย่านเมืองเก่า และชมถนนสไตล์ฝรั่งเศส", ["Hoan Kiem Lake", "Old Quarter", "Temple of Literature"]),
  destination("hoi-an", "Hoi An", "ฮอยอัน", "Vietnam", "Lantern-lit lanes, riverside cafes, and tailor shops.", "ตรอกโคมไฟ คาเฟ่ริมแม่น้ำ และร้านตัดเย็บเสื้อผ้า", ["Japanese Covered Bridge", "An Bang Beach", "Central Market"]),
  destination("da-nang", "Da Nang", "ดานัง", "Vietnam", "Long beaches, mountain viewpoints, and modern cafes.", "ชายหาดยาว จุดชมวิวบนภูเขา และคาเฟ่สมัยใหม่", ["My Khe Beach", "Marble Mountains", "Son Tra Peninsula"]),
  destination("ha-long-bay", "Ha Long Bay", "อ่าวฮาลอง", "Vietnam", "Limestone islands rise from calm emerald water.", "เกาะหินปูนตั้งตระหง่านเหนือผืนน้ำสีเขียวมรกต", ["Sung Sot Cave", "Ti Top Island", "Bai Tu Long Bay"]),
  destination("bali", "Bali", "บาหลี", "Indonesia", "Rice terraces, temple visits, and a warm island rhythm.", "นาขั้นบันได วัดเก่าแก่ และจังหวะชีวิตสบาย ๆ บนเกาะ", ["Ubud Market", "Tegallalang", "Uluwatu Temple"]),
  destination("yogyakarta", "Yogyakarta", "ยอกยาการ์ตา", "Indonesia", "Ancient stone temples and a lively local art scene.", "ชมโบราณสถานหินและแวะย่านศิลปะที่มีชีวิตชีวา", ["Borobudur", "Prambanan", "Malioboro"]),
  destination("singapore", "Singapore", "สิงคโปร์", "Singapore", "Garden landscapes, hawker food, and waterfront paths.", "สวนสวย อาหารฮอว์กเกอร์ และทางเดินเลียบอ่าว", ["Gardens by the Bay", "Chinatown", "Marina Bay"]),
  destination("kuala-lumpur", "Kuala Lumpur", "กัวลาลัมเปอร์", "Malaysia", "Markets, leafy temples, and skyline views.", "ตลาดท้องถิ่น วัดท่ามกลางต้นไม้ และวิวตึกสูงของเมือง", ["Petronas Towers", "Central Market", "Batu Caves"]),
  destination("penang", "Penang", "ปีนัง", "Malaysia", "Heritage shophouses, street murals, and bold local food.", "ตึกแถวเก่า ภาพวาดบนกำแพง และอาหารท้องถิ่นรสจัดจ้าน", ["George Town", "Kek Lok Si", "Gurney Drive"]),
  destination("seoul", "Seoul", "โซล", "South Korea", "Palace courtyards, design streets, and cozy cafes.", "ลานพระราชวัง ย่านดีไซน์ และคาเฟ่อบอุ่น", ["Gyeongbokgung", "Bukchon Hanok Village", "Gwangjang Market"]),
  destination("jeju", "Jeju", "เชจู", "South Korea", "Volcanic coastline, open trails, and island-grown produce.", "ชายฝั่งภูเขาไฟ เส้นทางเดินโล่ง ๆ และผลผลิตจากเกาะ", ["Seongsan Ilchulbong", "Seopjikoji", "Jeju Stone Park"]),
  destination("taipei", "Taipei", "ไทเป", "Taiwan", "Night-market flavors, hillside tea, and easy city hikes.", "ชิมอาหารตลาดกลางคืน จิบชาบนเนินเขา และเดินเขาใกล้เมือง", ["Longshan Temple", "Taipei 101", "Shilin Night Market"]),
  destination("hong-kong", "Hong Kong", "ฮ่องกง", "China", "Harbor ferries, hillside trails, and bright market lanes.", "เรือข้ามอ่าว เส้นทางเดินบนเขา และตรอกตลาดสีสันสดใส", ["Victoria Peak", "Star Ferry", "Temple Street"], "HKD"),
  destination("palawan", "Palawan", "ปาลาวัน", "Philippines", "Calm lagoons, limestone cliffs, and island-hopping days.", "ลากูนสงบ หน้าผาหินปูน และวันล่องเรือเที่ยวเกาะ", ["El Nido Lagoons", "Nacpan Beach", "Coron"]),
  destination("paris", "Paris", "ปารีส", "France", "Riverside walks, neighborhood bakeries, and art-filled halls.", "เดินเล่นริมแม่น้ำ แวะร้านขนมในย่านต่าง ๆ และชมงานศิลปะ", ["Louvre", "Le Marais", "Montmartre"]),
  destination("rome", "Rome", "โรม", "Italy", "Ancient streets, long lunches, and open piazzas.", "ถนนเก่าแก่ มื้อกลางวันสบาย ๆ และจัตุรัสกลางแจ้ง", ["Colosseum", "Pantheon", "Trastevere"]),
  destination("venice", "Venice", "เวนิส", "Italy", "Canal-side walks, small bacari, and quiet back lanes.", "เดินเลียบคลอง แวะร้านบาการีเล็ก ๆ และสำรวจตรอกสงบ", ["Rialto Market", "St. Mark's Square", "Dorsoduro"]),
  destination("florence", "Florence", "ฟลอเรนซ์", "Italy", "Renaissance art, artisan workshops, and hilltop sunsets.", "ชมศิลปะเรอเนซองส์ แวะเวิร์กช็อปช่างฝีมือ และชมอาทิตย์ตกบนเนิน", ["Uffizi Gallery", "Ponte Vecchio", "Piazzale Michelangelo"]),
  destination("barcelona", "Barcelona", "บาร์เซโลนา", "Spain", "Modernist architecture, beach paths, and tapas bars.", "สถาปัตยกรรมโมเดิร์นนิสต์ ทางเดินริมหาด และบาร์ทาปาส", ["Sagrada Família", "Park Güell", "El Born"]),
  destination("amsterdam", "Amsterdam", "อัมสเตอร์ดัม", "Netherlands", "Canal loops, hidden courtyards, and thoughtful museums.", "เดินวนเลียบคลอง แวะลานซ่อนตัว และชมพิพิธภัณฑ์", ["Jordaan", "Rijksmuseum", "De Pijp"]),
  destination("swiss-alps", "Swiss Alps", "เทือกเขาแอลป์สวิส", "Switzerland", "Alpine lakes, cable-car views, and village trails.", "ทะเลสาบบนเทือกเขา วิวจากกระเช้า และเส้นทางเดินผ่านหมู่บ้าน", ["Lauterbrunnen", "Grindelwald", "Lake Brienz"]),
  destination("santorini", "Santorini", "ซานโตรินี", "Greece", "Whitewashed lanes, caldera views, and volcanic beaches.", "ตรอกบ้านสีขาว วิวแคลดีรา และชายหาดภูเขาไฟ", ["Oia", "Fira", "Red Beach"]),
  destination("istanbul", "Istanbul", "อิสตันบูล", "Turkey", "Grand bazaars, ferry crossings, and layered city history.", "ตลาดใหญ่ เรือข้ามฝั่ง และประวัติศาสตร์ที่ซ้อนกันหลายยุค", ["Hagia Sophia", "Grand Bazaar", "Galata"]),
  destination("cappadocia", "Cappadocia", "คัปปาโดเกีย", "Turkey", "Valley walks, cave towns, and wide sunrise skies.", "เดินชมแนวหุบเขา แวะเมืองถ้ำ และชมท้องฟ้ากว้างยามเช้า", ["Göreme Open Air Museum", "Love Valley", "Uçhisar"]),
  destination("marrakech", "Marrakech", "มาร์ราคิช", "Morocco", "Courtyard riads, fragrant souks, and garden paths.", "ริยาดที่มีลานกลางบ้าน ตลาดเครื่องเทศหอม และสวนร่มรื่น", ["Jemaa el-Fnaa", "Bahia Palace", "Majorelle Garden"]),
  destination("cairo", "Cairo", "ไคโร", "Egypt", "Ancient monuments, river views, and bustling neighborhoods.", "ชมโบราณสถาน มองวิวแม่น้ำ และเดินสำรวจย่านที่คึกคัก", ["Giza Pyramids", "Khan el-Khalili", "Nile Corniche"]),
  destination("cape-town", "Cape Town", "เคปทาวน์", "South Africa", "Ocean roads, mountain trails, and small wine farms.", "ถนนเลียบทะเล เส้นทางบนภูเขา และไร่องุ่นขนาดเล็ก", ["Table Mountain", "Bo-Kaap", "Camps Bay"]),
  destination("new-york-city", "New York City", "นิวยอร์ก", "United States", "City blocks of food, culture, and riverside parks.", "เดินชมย่านอาหารและวัฒนธรรม แวะพักในสวนริมแม่น้ำ", ["Central Park", "High Line", "Brooklyn Bridge"]),
  destination("san-francisco", "San Francisco", "ซานฟรานซิสโก", "United States", "Hilltop streets, bayside paths, and neighborhood cafes.", "ถนนบนเนิน ทางเดินริมอ่าว และคาเฟ่ในย่านต่าง ๆ", ["Golden Gate Bridge", "Ferry Building", "Chinatown"]),
  destination("vancouver", "Vancouver", "แวนคูเวอร์", "Canada", "Harbor walks, forest trails, and mountain-framed views.", "เดินเล่นริมท่าเรือ เข้าป่า และชมวิวเมืองที่มีภูเขาเป็นฉากหลัง", ["Stanley Park", "Granville Island", "Grouse Mountain"]),
  destination("mexico-city", "Mexico City", "เม็กซิโกซิตี", "Mexico", "Museum courtyards, leafy plazas, and street-food stops.", "ลานพิพิธภัณฑ์ จัตุรัสร่มไม้ และจุดแวะชิมอาหารริมทาง", ["Chapultepec", "Centro Histórico", "Coyoacán"]),
  destination("sydney", "Sydney", "ซิดนีย์", "Australia", "Harbor walks, ocean pools, and neighborhood brunch.", "เดินเล่นริมอ่าว ว่ายน้ำในสระริมทะเล และแวะบรันช์ในย่านต่าง ๆ", ["Opera House", "Bondi to Coogee", "The Rocks"]),
  destination("queenstown", "Queenstown", "ควีนส์ทาวน์", "New Zealand", "Lakefront paths, alpine lookouts, and a cozy town center.", "ทางเดินริมทะเลสาบ จุดชมวิวเทือกเขา และใจกลางเมืองอบอุ่น", ["Lake Wakatipu", "Skyline Gondola", "Arrowtown"]),
  destination("prague", "Prague", "ปราก", "Czech Republic", "River crossings, old-town lanes, and lively cafe squares.", "ข้ามสะพานริมแม่น้ำ เดินย่านเมืองเก่า และนั่งคาเฟ่ในจัตุรัส", ["Charles Bridge", "Old Town Square", "Prague Castle"]),
  destination("reykjavik", "Reykjavik", "เรคยาวิก", "Iceland", "Colorful harbor streets, Nordic design, and mountain views.", "ถนนท่าเรือสีสันสดใส งานดีไซน์นอร์ดิก และวิวภูเขา", ["Hallgrímskirkja", "Old Harbour", "Sun Voyager"]),
];

export function getRandomTravelDestination() {
  return travelDestinations[randomInt(0, travelDestinations.length)];
}
