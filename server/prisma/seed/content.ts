export const TESTIMONIALS = [
  {
    name: "Aditya Menon",
    city: "Gurugram",
    rating: 5,
    quote:
      "They pointed out a small stone chip on the bonnet before I noticed it. The inspection report had already photographed it and the price reflected it. That honesty is why I bought the X3.",
    carName: "BMW X3 20d M Sport",
    order: 1
  },
  {
    name: "Ritika Shah",
    city: "Mumbai",
    rating: 5,
    quote:
      "The Mini was exactly as described. The handover took an hour, everything from RC to insurance was already filed, and they followed up a month later to check the car was settling in.",
    carName: "MINI Cooper S 3-Door",
    order: 2
  },
  {
    name: "Farhan Qureshi",
    city: "Hyderabad",
    rating: 5,
    quote:
      "I wanted a convertible and had looked at three elsewhere. RCB Motors was the only place with a proper dossier — service records, paint readings, even the roof mechanism test. The Z4 was worth the wait.",
    carName: "BMW Z4 sDrive20i",
    order: 3
  },
  {
    name: "Meera Krishnan",
    city: "Bengaluru",
    rating: 5,
    quote:
      "The ES 300h was for my parents. They spent an afternoon with the car, no one rushed them, and the hybrid battery report was ready without asking. A very calm way to buy a car.",
    carName: "Lexus ES 300h Luxury",
    order: 4
  },
  {
    name: "Rohit Sethi",
    city: "New Delhi",
    rating: 4,
    quote:
      "Straightforward part exchange on my old A4 and fair paperwork throughout. One small delay with the RC transfer, but they kept me updated every week until it was done.",
    carName: "Audi A4 Premium Plus",
    order: 5
  },
  {
    name: "Ananya Ghosh",
    city: "Pune",
    rating: 5,
    quote:
      "I was nervous about buying my first EV used. They walked me through the battery state of health, charging speeds and what to expect in summer. Two months in, the range is exactly as promised.",
    carName: "Tata Nexon EV Max",
    order: 6
  }
] as const;

export const FAQS = [
  {
    question: "How thoroughly is each car inspected?",
    answer:
      "Every car goes through a 12-point mechanical and cosmetic inspection by our own technicians. We photograph and note anything that fails, including cosmetic wear, and the report forms part of the vehicle dossier. You can read it before you drive the car.",
    category: "Inspection",
    order: 1
  },
  {
    question: "Can I book a test drive?",
    answer:
      "Yes. Test drives are by appointment at our Andheri West, Mumbai showroom. Share your preferred date and time and we will confirm the slot with the car ready. Bring a valid driving licence.",
    category: "Buying",
    order: 2
  },
  {
    question: "Do you help with car finance?",
    answer:
      "We work with reputed lending partners and can introduce you to them. Approval, interest rate and tenure are decided by the lender based on your profile. We do not charge a fee for the introduction.",
    category: "Finance",
    order: 3
  },
  {
    question: "Can I exchange my current car?",
    answer:
      "Yes. Send us the make, model, year, kilometres and a few photographs, and our team will give you an indicative valuation. The final figure is confirmed after a physical inspection.",
    category: "Exchange",
    order: 4
  },
  {
    question: "How do you verify the odometer?",
    answer:
      "We check the odometer against service records, insurance history, tyre wear and diagnostic data. If a car has an inconsistency we either do not list it or state the finding clearly in the dossier.",
    category: "Inspection",
    order: 5
  },
  {
    question: "Do you handle the RC transfer?",
    answer:
      "Yes. Our team manages the RC transfer, hypothecation removal, NOC and insurance transfer. We keep you updated at each stage and share the completed documents once the process closes.",
    category: "Paperwork",
    order: 6
  },
  {
    question: "Is there any warranty on a pre-owned car?",
    answer:
      "Where the manufacturer warranty or extended warranty is still valid, it transfers to you. On cars outside warranty we disclose that clearly. Extended warranty may be available at additional cost, subject to the provider's inspection.",
    category: "Warranty",
    order: 7
  },
  {
    question: "Can you deliver outside Mumbai?",
    answer:
      "Yes. We can arrange enclosed or open transport to most Indian cities at cost. The car is insured for transit and we share the driver and vehicle details before dispatch.",
    category: "Delivery",
    order: 8
  }
] as const;

export const BANNERS = [
  {
    key: "banner-1",
    title: "The art of arriving.",
    subtitle: "A small, deliberate collection of pre-owned luxury cars. Mumbai.",
    linkUrl: "/#showrooms",
    placement: "HOME_HERO" as const,
    order: 1
  },
  {
    key: "banner-2",
    title: "One address. One standard.",
    subtitle: "Visit us in Andheri West, Mumbai. Private viewings seven days a week.",
    linkUrl: "/#showrooms",
    placement: "HOME_SECONDARY" as const,
    order: 1
  },
  {
    key: "banner-3",
    title: "Finance, without the fine print.",
    subtitle: "Speak to our team about lending partners, tenure and on-road funding.",
    linkUrl: "/#visit",
    placement: "FINANCE" as const,
    order: 1
  },
  {
    key: "banner-4",
    title: "About RCB Motors",
    subtitle: null,
    linkUrl: null,
    placement: "ABOUT_HERO" as const,
    order: 1,
    imageUrl: "/img/about-hero.webp"
  }
] as const;

export const BLOG_POSTS = [
  {
    slug: "buying-a-used-luxury-car-in-india",
    title: "The calm buyer's guide to a pre-owned luxury car",
    excerpt:
      "Buying used does not have to mean guesswork. A practical sequence for paperwork, inspection and negotiation — before you fall for the paint.",
    coverKey: "blog-1",
    author: "RCB Motors Editorial",
    category: "Buying Guide",
    readMinutes: 7,
    publishedAt: "2026-11-12",
    content: `## Start with the file, not the paint

A beautiful car with a messy history is an expensive hobby. Before you drive anything, ask for the registration certificate, the insurance policy, the service record and the purchase invoice. The RC tells you the ownership sequence and the registration date. The service record tells you whether the car was maintained on time or only when something broke.

On a luxury car, a gap of 18 months between services is a bigger warning sign than high mileage.

## The three questions that save the most money

1. **Who owned it, and for how long?** A one-owner car with a complete file is easier to value and easier to resell.
2. **What has been painted?** Original paint is not a religious requirement, but undocumented panel work is. Ask for paint-meter readings and photographs of the repair.
3. **What is due next?** Tyres, brakes, suspension bushes and the major service are the expensive items. A car that needs all four is not the bargain it appears to be.

## Read the inspection report like an owner

A useful report is specific: tread depths in millimetres, brake pad percentages, paint thickness readings, fault codes, battery state of health. A report that says "engine good" is marketing, not inspection.

Look for the items the seller did **not** fix. A scuffed bumper is easy; a leaking air suspension strut is not. If the report is clean, ask what was excluded from the inspection.

## Price the car, not the badge

Compare three things: the current market asking price for the same variant, the cost of bringing this particular car to a good standard, and the price of the nearest alternative. The cheapest car is rarely the least expensive one.

A fair negotiation starts with a shared inspection report. If the seller will not allow an independent inspection, that is your answer.

## The paperwork sequence

- Verify the chassis and engine numbers against the RC.
- Check for active loans or hypothecation on the RC.
- Confirm insurance validity and claim history.
- Get an NOC if the car is registered in another state.
- Complete the transfer in the buyer's name before handing over the full amount, or use a documented escrow arrangement.
- Keep copies of every receipt, transfer form and delivery note.

None of this is glamorous. All of it is what lets you enjoy the car after the keys change hands.

## A final test

Sleep on it. A car that still makes sense the next morning is usually the right one.`,
    seoTitle: "The calm buyer's guide to a pre-owned luxury car | RCB Motors",
    seoDescription:
      "A practical guide to buying a used luxury car in India: paperwork, inspection reports, paint checks, negotiation and RC transfer."
  },
  {
    slug: "used-car-inspection-checklist",
    title: "Twelve things we check before a car reaches our floor",
    excerpt:
      "The unglamorous list behind every RCB Motors dossier — from cold-start behaviour to the state of the underbody.",
    coverKey: "blog-2",
    author: "RCB Motors Workshop",
    category: "Inspection",
    readMinutes: 6,
    publishedAt: "2026-10-28",
    content: `## Why a checklist beats a feeling

A clean cabin and a smooth test drive can hide a lot. Our inspection is deliberately boring: the same twelve checks, in the same order, with photographs and measurements. Here is what we look for.

## 1. Engine and drivetrain

Cold start, idle quality, oil seepage, coolant condition, turbo health and fault codes. On diesel cars we check injector corrections and DPF status.

## 2. Transmission and clutch

Shift quality hot and cold, hesitation, judder and adaptation values. On dual-clutch cars we check clutch wear data where the manufacturer exposes it.

## 3. Suspension and steering

Strut leaks, bushing cracks, ride height, steering play and unusual noises over broken surfaces. Air suspension gets a full raise-and-lower cycle.

## 4. Brakes and tyres

Pad and disc thickness, tyre tread across three points, manufacturing dates and uneven wear. A matching set of premium tyres is worth real money.

## 5. Electricals and electronics

Every window, seat, mirror, camera, sensor and charging point. We scan all control modules and record stored faults before clearing anything.

## 6. Air conditioning

Vent temperature, compressor behaviour, blower noise and cabin filter condition. A weak AC can be a ₹70,000 repair on some German cars.

## 7. Interior condition

Seat bolsters, steering wheel wear, headliner, carpets, smells and evidence of water ingress. Wear should match the odometer.

## 8. Exterior paint and panels

Paint thickness readings on every panel, gap alignment, stone chips and previous repairs. We photograph anything we would mention to a friend.

## 9. Chassis and underbody

Scrapes, bent suspension components, weld repairs and rust. A lift is non-negotiable; a torch on a driveway is not an inspection.

## 10. Service history and odometer

Stamps, invoices, dates and mileage progression. We cross-check the odometer with service records, insurance and diagnostic data.

## 11. Documents and RC

Ownership sequence, hypothecation, NOC status, insurance claims and key count. Missing documents become our problem before they become yours.

## 12. Road test

At least 15 km across city roads and a fast section. We listen for wind noise, vibration, pulling and hesitation, and we test every driver aid.

## What happens after

Anything that fails is either repaired with an invoice in the file or disclosed in the listing. We would rather lose a sale than explain a surprise later.`,
    seoTitle: "Used car inspection checklist: 12 checks | RCB Motors",
    seoDescription:
      "The 12-point used car inspection RCB Motors runs on every vehicle, from engine and transmission checks to paint readings and road tests."
  },
  {
    slug: "petrol-diesel-hybrid-ev",
    title: "Petrol, diesel, hybrid or electric: choosing your next pre-owned car",
    excerpt:
      "The right fuel depends less on fashion and more on your daily distance, charging access and how long you keep cars.",
    coverKey: "blog-3",
    author: "RCB Motors Editorial",
    category: "Ownership",
    readMinutes: 8,
    publishedAt: "2026-09-30",
    content: `## Begin with your week, not the brochure

Write down your typical week: daily commute, weekend runs, annual road trips and whether you can charge at home. The answer usually eliminates two of the four options immediately.

## Petrol

Best for low annual mileage, short ownership and cars that sit for days. Modern turbo-petrols are refined and quick, but city economy in a large SUV can be sobering. Service costs are generally lower than diesel, and resale is strong on desirable variants.

**Choose petrol if:** you drive under about 12,000 km a year, want the widest choice, or plan to keep the car less than four years.

## Diesel

Still the long-distance champion. A well-maintained diesel delivers strong torque and real-world economy on the highway. The risks are DPF clogging in short-city use, injector and turbo repairs, and older cars facing restrictions in some cities.

**Choose diesel if:** you regularly cover 15,000 km or more a year, mostly on open roads, and the car has a documented service history.

## Hybrid

A self-charging hybrid is a good compromise for city-heavy use without a charger. Fuel economy is excellent in traffic, the drivetrain is smooth, and you do not need to plan around charging. The battery is small and usually well protected, but ask for a battery health report on older cars.

**Choose hybrid if:** you drive mostly in the city, want low running costs and cannot charge at home.

## Electric

An EV is superb if you can charge where you park. Running costs are low, refinement is excellent and there is no exhaust maintenance. The things to verify are battery state of health, charging capability, warranty transferability and the cost of a replacement battery out of warranty.

**Choose electric if:** you have home or office charging, mostly do under 250 km a day, and the car's battery warranty still has meaningful life.

## The ownership maths

Do not compare only the sticker price. Add fuel or charging, insurance, tyres, the next major service and expected depreciation over your ownership period. A cheaper petrol car can beat a diesel on total cost if you drive 8,000 km a year; a hybrid can beat both in dense city traffic.

## The test drive that tells you the most

Drive the car on the roads you use every day, not just the smooth showroom route. Include a traffic crawl, a fast merge and a rough patch. Then park it and check that you still like the cabin.

The right fuel is the one that fits your week. The right car is the one you would still choose after doing the maths.`,
    seoTitle: "Petrol, diesel, hybrid or EV for your next used car? | RCB Motors",
    seoDescription:
      "A practical comparison of petrol, diesel, hybrid and electric pre-owned cars in India, based on mileage, charging access and ownership costs."
  }
] as const;

export const PAGE_SEO = [
  {
    path: "/",
    title: "RCB Motors — Curated Luxury Automobiles",
    description:
      "A small, deliberate collection of inspected pre-owned luxury automobiles, presented with full history and transparent pricing.",
    ogImageKey: "banner-1"
  },
  {
    path: "/collection",
    title: "Current Stock | RCB Motors",
    description:
      "Browse the current RCB Motors collection of pre-owned luxury automobiles, each inspected and documented before it reaches the floor.",
    ogImageKey: "banner-2"
  },
  {
    path: "/sell-your-car",
    title: "Sell Your Car | RCB Motors",
    description:
      "Sell or part-exchange your luxury car with RCB Motors. A clear valuation, an inspection and a straightforward transfer.",
    ogImageKey: "banner-3"
  },
  {
    path: "/bespoke-sourcing",
    title: "Bespoke Sourcing | RCB Motors",
    description:
      "Tell RCB Motors what you are looking for. We source specific specifications and colours from trusted owners and dealers.",
    ogImageKey: "banner-2"
  },
  {
    path: "/about",
    title: "About RCB Motors — Curated Luxury Automobiles",
    description:
      "Meet the people and principles behind RCB Motors, a quiet, considered way to buy a pre-owned luxury automobile.",
    ogImageKey: "banner-1"
  },
  {
    path: "/our-founders",
    title: "Our Founders | RCB Motors",
    description:
      "Meet the founders of RCB Motors — the people behind our curated pre-owned luxury cars in Mumbai.",
    ogImageKey: "banner-2"
  },
  {
    path: "/clients",
    title: "Our Clients | RCB Motors",
    description:
      "RCB Motors is proud to be the preferred choice for India's leading automotive brands, banks, studios and corporate houses.",
    ogImageKey: "banner-2"
  },
  {
    path: "/contact",
    title: "Contact RCB Motors",
    description:
      "Call, message or visit RCB Motors. Book a private viewing and speak to the team about a car in the collection.",
    ogImageKey: "banner-3"
  }
] as const;

export const FOUNDERS = [
  {
    name: "Mayyank Peswaani",
    role: "Founder & Entrepreneur",
    tagline: "A Passion for Automobiles. A Commitment to Trust.",
    headline: "The Man Behind RCB Motors",
    bio: [
      "With over a decade of experience in the automobile industry, Mayyank Peswaani founded RCB Motors with a vision to redefine the pre-owned luxury car experience.",
      "Driven by a passion for exceptional automobiles and an uncompromising approach to quality, he has built his business around carefully selected vehicles, transparent transactions and lasting customer relationships.",
      "His philosophy is simple: luxury is not just about the car you drive, but the confidence you have in the person you buy it from."
    ],
    stats: [
      { value: "10+", label: "Years in the automobile industry" },
      { value: "RCB", label: "Built on trust and quality" }
    ],
    quote: "Quality over quantity. Trust over transactions.",
    quoteAttribution: "Mayyank Peswaani · Founder, RCB Motors",
    phone: "+91 95555 55632",
    photoUrl: null,
    position: 1,
    active: true
  },
  {
    name: "Sharan Phulwani",
    role: "Founder & Partner",
    tagline: "The Numbers Behind the Business. The Mind Behind the Finance.",
    headline: "",
    bio: [
      "With 10 years in the business, Sharan brings a numbers-driven approach to RCB Motors. His strengths lie in financial planning, business analysis, deal evaluation and understanding the economics behind every transaction.",
      "He plays a key role in the financial and analytical side of the business, ensuring decisions are backed by numbers, discipline and commercial understanding."
    ],
    stats: [{ value: "10", label: "Years in the business" }],
    quote: "Every great business decision starts with understanding the numbers.",
    quoteAttribution: "Sharan Phulwani · Founder & Partner, RCB Motors",
    phone: "+91 96531 85202",
    photoUrl: null,
    position: 2,
    active: true
  }
] as const;

/**
 * Seeded clients, in display order. Every client is active and ships with a
 * typographic wordmark image under client/public/logos/clients/ (generated by
 * scripts/generate-client-logos.mjs). The owner can replace any wordmark with
 * an official logo, hide a client or reorder the list from Admin → Clients.
 */
export const CLIENTS = [
  { name: "BMW", logoUrl: "/logos/clients/bmw.webp" },
  { name: "Mercedes-Benz", logoUrl: "/logos/clients/mercedes-benz.webp" },
  { name: "Audi", logoUrl: "/logos/clients/audi.webp" },
  { name: "Range Rover", logoUrl: "/logos/clients/range-rover.webp" },
  { name: "Kotak Mahindra Bank", logoUrl: "/logos/clients/kotak-mahindra-bank.webp" },
  { name: "HSBC", logoUrl: "/logos/clients/hsbc.webp" },
  { name: "Bank of America", logoUrl: "/logos/clients/bank-of-america.webp" },
  { name: "The Collective Studio", logoUrl: "/logos/clients/the-collective-studio.webp" },
  { name: "Yash Raj Films", logoUrl: "/logos/clients/yash-raj-films.webp" },
  { name: "ICICI Bank", logoUrl: "/logos/clients/icici-bank.webp" },
  { name: "HDFC Bank", logoUrl: "/logos/clients/hdfc-bank.webp" },
  { name: "Bajaj Finance", logoUrl: "/logos/clients/bajaj-finance.webp" },
  {
    name: "Motilal Oswal Financial Services",
    logoUrl: "/logos/clients/motilal-oswal-financial-services.webp"
  },
  { name: "Nippon India", logoUrl: "/logos/clients/nippon-india.webp" }
] as const;

export const SITE_SETTINGS = [
  {
    key: "dealership",
    value: {
      name: "RCB Motors",
      logoUrl: "/brand/logo-on-dark.png",
      phone: "+91 95555 55632",
      whatsapp: "91955555632",
      email: "Info.rightcarbuy@gmail.com",
      address: "Lotus Business Park, Veera Desai Industrial Estate, Andheri West, Mumbai, Maharashtra 400053",
      openingHours: "Mon–Sun · 10:00–19:30",
      socials: {
        instagram: "",
        facebook: "",
        youtube: "",
        linkedin: "",
        x: ""
      }
    }
  },
  {
    key: "trustStats",
    // Empty by default: stats appear only when an admin enters verified
    // figures in Admin → Settings. Never seed unverified numbers.
    value: []
  },
  {
    key: "showSoldCars",
    value: true
  },
  {
    key: "googleReviewsUrl",
    value: ""
  },
  {
    key: "googleWriteReviewUrl",
    value: ""
  },
  {
    key: "googleRating",
    value: null
  },
  {
    key: "googleReviewCount",
    value: null
  },
  {
    key: "showReviews",
    value: true
  }
] as const;

