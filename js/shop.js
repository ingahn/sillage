// Official product pages and product photos for each perfume, from each brand's own site.
// A perfume with no "img" shows the drawn Sillage bottle instead.
// "crop" zooms the photo onto the bottle: [image width, left, top] as % of the square frame.
const SHOP = {
  "glossier-you": {
    "url": "https://glossier.com/products/glossier-you",
    "img": "https://www.glossier.com/cdn/shop/files/glossier-fragrance-you-01.png?v=1762200697",
    "crop": [
      161.5,
      -33.0,
      -88.8
    ]
  },
  "ag-cloud": {
    "url": "https://arianagrandefragrances.com/products/cloud",
    "img": "https://arianagrandefragrances.com/cdn/shop/files/cloud_1024x1024.webp?v=1749775674"
  },
  "sdj-62": {
    "url": "https://www.soldejaneiro.com/products/cheirosa-62-perfume-mist",
    "img": "https://soldejaneiro.com/cdn/shop/files/01_SDJ_PPage_DTC_C62_240ML_OVERHEAD_RGB_1452X1452_222bd1a6-2a46-4d97-9101-d4c20edacc6c.jpg?v=1788866500",
    "crop": [
      121.3,
      -8.6,
      -15.5
    ]
  },
  "kayali-vanilla-28": {
    "url": "https://us.kayali.com/products/vanilla-28",
    "img": "https://us.kayali.com/cdn/shop/files/Vanilla_28_100_d5e20e92-2e80-4a3e-9235-0631fad584b4.png?v=1759851587&width=1024",
    "crop": [
      130.0,
      -15.1,
      -15.3
    ]
  },
  "ysl-libre": {
    "url": "https://www.yslbeautyus.com/fragrance/womens-fragrances/libre/libre-eau-de-parfum/109YSL.html",
    "img": "https://www.yslbeautyus.com/dw/image/v2/AANG_PRD/on/demandware.static/-/Sites-ysl-master-catalog/default/dw3cedbd53/Images2019/Libre%20Eau%20De%20Parfum/90mL/3614272648425.jpg?sw=600",
    "crop": [
      98.8,
      1.5,
      0.8
    ]
  },
  "ysl-black-opium": {
    "url": "https://www.yslbeautyus.com/fragrance/womens-fragrances/black-opium/black-opium-eau-de-parfum/252YSL.html",
    "img": "https://www.yslbeautyus.com/dw/image/v2/AANG_PRD/on/demandware.static/-/Sites-ysl-master-catalog/default/dwfe82221c/Black%20Opium%20Packshots/BO%20EDP/3365440787858.jpg?sw=600",
    "crop": [
      144.6,
      -22.4,
      -22.4
    ]
  },
  "lancome-lveb": {
    "url": "https://www.lancome-usa.com/fragrance/fragrance-by-collection/la-vie-est-belle/la-vie-est-belle-eau-de-parfum/100606.html",
    "img": "https://www.lancome-usa.com/dw/image/v2/AANG_PRD/on/demandware.static/-/Sites-lancome-us-master-catalog/default/dwf8960ed7/pdp/100606/ALT0-3605533286555-PACKSHOT.jpg?sw=600",
    "crop": [
      102.6,
      -6.5,
      -4.4
    ]
  },
  "chanel-coco-mademoiselle": {
    "url": "https://www.chanel.com/us/fragrance/p/116520/coco-mademoiselle-eau-de-parfum-spray/",
    "img": "https://www.chanel.com/images/t_one/w_0.51,h_0.51,c_crop/q_auto:good,f_auto,fl_lossy,dpr_1.1/w_620/coco-mademoiselle-eau-de-parfum-spray-3-4fl-oz--packshot-default-116520-9564892495902.jpg",
    "crop": [
      126.3,
      -10.7,
      -16.9
    ]
  },
  "chanel-chance-tendre": {
    "url": "https://www.chanel.com/us/fragrance/p/126290/chance-eau-tendre-eau-de-toilette-spray/",
    "img": "https://www.chanel.com/images/t_one/w_0.51,h_0.51,c_crop/q_auto:good,f_auto,fl_lossy,dpr_1.1/w_620/chance-eau-tendre-eau-de-toilette-spray-1-2fl-oz--packshot-default-126290-9564851601438.jpg",
    "crop": [
      173.1,
      -34.3,
      -39.3
    ]
  },
  "dior-miss-dior": {
    "url": "https://www.dior.com/en_us/beauty/products/miss-dior-eau-de-parfum-Y0000393.html",
    "img": "https://www.dior.com/dw/image/v2/BGXS_PRD/on/demandware.static/-/Sites-master_dior/default/dwa1f2f5d4/Y0000393/Y0000393_E000001555_E01_ZHC.jpg?sw=800",
    "crop": [
      290.9,
      -89.5,
      -53.5
    ]
  },
  "mj-daisy": {
    "url": "https://www.marcjacobs.com/us-en/daisy-eau-de-toilette-50-ml/31655513027.html"
  },
  "ch-good-girl": {
    "url": "https://www.carolinaherrera.com/us/en/p-fragrance/good-girl-eau-de-parfum",
    "img": "https://medias.carolinaherrera.com/medias/sys_master/images/h94/ha1/11055810379806/11055810314270/11055810314270.jpg",
    "crop": [
      115.6,
      -5.9,
      -25.8
    ]
  },
  "replica-lazy-sunday": {
    "url": "https://www.maisonmargiela.com/en-us/replica-lazy-sunday-morning-eau-de-toilette-S33YX0018S10932001.html",
    "img": "https://www.maisonmargiela.com/dw/image/v2/AAPK_PRD/on/demandware.static/-/Sites-margiela-master-catalog/default/dw2b620cab/images/large/S33YX0018_S10932_001_F.webp?sw=800&sfrm=jpg&q=80",
    "crop": [
      111.3,
      -5.3,
      -43.3
    ]
  },
  "replica-fireplace": {
    "url": "https://www.maisonmargiela.com/en-us/replica-by-the-fireplace-eau-de-toilette-S33YX0024S11331961.html",
    "img": "https://www.maisonmargiela.com/dw/image/v2/AAPK_PRD/on/demandware.static/-/Sites-margiela-master-catalog/default/dwa3b982cd/images/large/S33YX0024_S11331_961_F.webp?sw=800&sfrm=jpg&q=80",
    "crop": [
      111.1,
      -5.4,
      -43.2
    ]
  },
  "replica-beach-walk": {
    "url": "https://www.maisonmargiela.com/en-us/replica-beach-walk-eau-de-toilette-S33YX0014S10931001.html",
    "img": "https://www.maisonmargiela.com/dw/image/v2/AAPK_PRD/on/demandware.static/-/Sites-margiela-master-catalog/default/dw53b06c9b/images/large/S33YX0014_S10931_001_F.webp?sw=800&sfrm=jpg&q=80",
    "crop": [
      110.5,
      -5.0,
      -43.1
    ]
  },
  "lelabo-santal-33": {
    "url": "https://www.lelabofragrances.com/santal-33-147.html",
    "img": "https://lelabo.ips.photos/lelabo-java/images/skus/050PS33100__PRODUCT_01--IMG_1200--SANTAL33-200129705.jpg"
  },
  "mfk-br540": {
    "url": "https://www.franciskurkdjian.com/us-en/p/baccarat-rouge-540-eau-de-parfum-RA12231.html",
    "img": "https://www.franciskurkdjian.com/dw/image/v2/BJSB_PRD/on/demandware.static/-/Sites-mfk-master-catalog/default/dwfc4022d2/BACCARAT_ROUGE_540/FRAGRANCE/3700559605417_BR540_EDP_200ML_1.png?sw=640&sh=640&strip=false",
    "crop": [
      107.0,
      0.5,
      1.8
    ]
  },
  "phlur-missing-person": {
    "url": "https://phlur.com/products/missing-person-50ml",
    "img": "https://phlur.com/cdn/shop/products/1-PHLUR_PDP_MissingPerson_EDP_CapOn_1000x.jpg?v=1659480801"
  },
  "clinique-happy": {
    "url": "https://www.clinique.com/products/clinique-happy-eau-de-parfum-spray",
    "img": "https://www.clinique.com/cdn/shop/files/cl_sku_635M01_3000x3000_0.png?v=1797365836&width=1200",
    "crop": [
      124.6,
      -12.0,
      -15.9
    ]
  },
  "dg-light-blue": {
    "url": "https://www.dolcegabbana.com/en-us/beauty/perfumes-for-her/light-blue/light-blue-eau-de-toilette---VT01JMVT0009V000.html",
    "img": "https://www.dolcegabbana.com/on/demandware.static/-/Sites-15/default/dw8a77087f/images/zoom/VT01JMVT000_9V000_0.jpg",
    "crop": [
      103.3,
      1.2,
      -17.7
    ]
  },
  "tf-black-orchid": {
    "url": "https://www.tomfordbeauty.com/products/black-orchid-eau-de-parfum",
    "img": "https://www.tomfordbeauty.com/cdn/shop/files/tf_sku_T5H501_2000x2000_0_3a39baa5-8d1a-4526-a178-ecdd42dff187.png?v=1797390083",
    "crop": [
      116.1,
      -7.6,
      -8.0
    ]
  },
  "tf-lost-cherry": {
    "url": "https://www.tomfordbeauty.com/products/lost-cherry-eau-de-parfum",
    "img": "https://www.tomfordbeauty.com/cdn/shop/files/tf_sku_T5S501_3000x3000_0_3454e5f6-ec3e-4a2d-8f59-b7aed616d38b.png?v=1797387936",
    "crop": [
      115.2,
      -7.6,
      -7.8
    ]
  },
  "tf-oud-wood": {
    "url": "https://www.tomfordbeauty.com/products/oud-wood-eau-de-parfum",
    "img": "https://www.tomfordbeauty.com/cdn/shop/files/tf_sku_T5S301_3000x3000_0.png?v=1797387934",
    "crop": [
      114.7,
      -7.3,
      -7.7
    ]
  },
  "gucci-bloom": {
    "url": "https://www.gucci.com/us/en/pr/beauty/fragrances/fragrances-for-women/gucci-bloom-100ml-eau-de-parfum-p-488830999990099"
  },
  "valentino-bir-donna": {
    "url": "https://www.valentino-beauty.us/fragrances/fragrances-women/fragrances-women-born-in-roma/born-in-roma-donna-eau-de-parfum-MPL00468.html",
    "img": "https://www.valentino-beauty.us/dw/image/v2/AAFM_PRD/on/demandware.static/-/Sites-valentino-master-catalog/default/dwd9c1eb7d/images/pdp/MPL00468/3614272761445.jpg?sw=800",
    "crop": [
      116.8,
      -8.5,
      -15.9
    ]
  },
  "burberry-her": {
    "url": "https://us.burberry.com/her-eau-de-parfum-50ml-p40804581",
    "img": "https://media.assets.burberry.com/image/upload/F69B2B97-3537-4C68-B79E-6DC8650F9CCA",
    "crop": [
      174.6,
      -40.1,
      -45.9
    ]
  },
  "eilish": {
    "url": "https://store.billieeilish.com/products/eilish-eau-de-parfum",
    "img": "https://store.billieeilish.com/cdn/shop/files/Eilish_1.png?v=1795633297&width=800"
  },
  "jm-wood-sage": {
    "url": "https://www.jomalone.com/product/25946/32241/colognes/wood-sage-sea-salt-cologne",
    "img": "https://www.jomalone.com/media/export/cms/products/1000x1000/jo_sku_L41501_1000x1000_0.png",
    "crop": [
      123.3,
      -17.9,
      -14.4
    ]
  },
  "jm-pear-freesia": {
    "url": "https://www.jomalone.com/product/25946/12553/colognes/english-pear-freesia-cologne",
    "img": "https://www.jomalone.com/media/export/cms/products/1000x1000/jo_sku_L26L01_1000x1000_0.png",
    "crop": [
      123.5,
      -18.0,
      -14.4
    ]
  },
  "prada-paradoxe": {
    "url": "https://www.prada-beauty.com/fragrance/paradoxe/paradoxe-eau-de-parfum/MPL01610.html",
    "img": "https://www.prada-beauty.com/dw/image/v2/AAFM_PRD/on/demandware.static/-/Sites-prada-master-catalog/default/dw27cf9312/images/pdp/Womens%20-%20Packshots%20-2027/Paradoxe/MPL01610%20-%20Paradoxe%20EDP/Paradoxe_EDP_Packshot_90ml.jpg?sw=800",
    "crop": [
      111.3,
      -9.6,
      -6.1
    ]
  },
  "dior-sauvage": {
    "url": "https://www.dior.com/en_us/beauty/products/sauvage-eau-de-toilette-Y0685240.html",
    "img": "https://www.dior.com/dw/image/v2/BGXS_PRD/on/demandware.static/-/Sites-master_dior/default/dw9c053b08/Y0685240/Y0685240_C099600545_E01_ZHC.jpg?sw=800",
    "crop": [
      246.2,
      -70.2,
      -33.2
    ]
  },
  "chanel-bleu": {
    "url": "https://www.chanel.com/us/fragrance/p/107360/bleu-de-chanel-eau-de-parfum-spray/",
    "img": "https://www.chanel.com/images/t_one/w_0.51,h_0.51,c_crop/q_auto:good,f_auto,fl_lossy,dpr_1.1/w_620/bleu-de-chanel-eau-de-parfum-spray-3-4fl-oz--packshot-default-107360-9564894232606.jpg",
    "crop": [
      119.6,
      -6.5,
      -14.0
    ]
  },
  "versace-eros": {
    "url": "https://www.versace.com/us/en/men/accessories/fragrances-body-care/eros/eros-edt-100-ml-blue/R740010-R100MLS_RNUL.html",
    "img": "https://www.versace.com/dw/image/v2/BGWN_PRD/on/demandware.static/-/Sites-ver-master-catalog/default/dw8b197414/original/90_R740010-R100MLS_RNUL_20_Eros~EDT~100~ml-Accessories-Versace-online-store_3_1.jpg?sw=850&q=85&strip=true",
    "crop": [
      123.4,
      -11.6,
      -34.1
    ]
  },
  "armani-adg": {
    "url": "https://www.giorgioarmanibeauty-usa.com/fragrances/mens-cologne/acqua-di-gio/acqua-di-gio-eau-de-toilette/A005.html",
    "img": "https://www.giorgioarmanibeauty-usa.com/dw/image/v2/AANG_PRD/on/demandware.static/-/Sites-gab-master-catalog/default/dw360bc712/products/2025/A005%20RESTAGE/3614273955560_01.jpg?sw=800",
    "crop": [
      168.4,
      -33.9,
      -67.2
    ]
  },
  "rabanne-1-million": {
    "url": "https://www.rabanne.com/us/en_US/fragrance/p/1-million--000000000065249551",
    "img": "https://medias.rabanne.com/medias/sys_master/images/h5c/h73/11035894382622/11035894317086/11035894317086.jpg",
    "crop": [
      88.6,
      -7.4,
      -12.7
    ]
  },
  "kilian-ldbs": {
    "url": "https://www.bykilian.com/product/19797/50771/perfume/love-dont-be-shy/the-narcotics",
    "img": "https://www.bykilian.com/media/images/products/833x968/kl_sku_N3E601_833x968_0.jpg"
  },
  "byredo-mojave-ghost": {
    "url": "https://www.byredo.com/us_en/p/mojave-ghost-eau-de-parfum",
    "img": "https://www.byredo.com/cdn-cgi/image/format=auto,quality=70/https://www.byredo.com/media/catalog/product/cache/74c1057f7991b4edb2bc7bdaa94de933/0/0/0065204854_1_full_no.jpg",
    "crop": [
      186.9,
      -49.6,
      -70.4
    ]
  },
  "jhag-not-a-perfume": {
    "url": "https://us.juliettehasagun.com/products/not-a-perfume-parfum",
    "img": "https://us.juliettehasagun.com/cdn/shop/files/03_Not_A_Perfume_Packshot_bestseller_200ml_fcfa45e3-d48a-431b-9ecf-0962fa34460d_1200x1200.jpg?v=1740580581",
    "crop": [
      108.6,
      -4.8,
      -1.4
    ]
  },
  "vs-bombshell": {
    "url": "https://www.victoriassecret.com/us/vs/beauty-catalog/5000010457",
    "img": "https://www.victoriassecret.com/p/760x1013/png/zz/25/03/20/02/112542112457_OM_F.jpg",
    "crop": [
      162.4,
      -31.2,
      -94.4
    ]
  },
  "dior-jadore": {
    "url": "https://www.dior.com/en_us/beauty/products/j%E2%80%99adore-eau-de-parfum-Y0998031.html",
    "img": "https://www.dior.com/dw/image/v2/BGXS_PRD/on/demandware.static/-/Sites-master_dior/default/dw02c781c0/Y0998031/Y0998031_C099800244_E01_ZHC.jpg?sw=800",
    "crop": [
      250.8,
      -73.0,
      -35.7
    ]
  }
};
