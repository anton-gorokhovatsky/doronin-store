// Hand-traced coordinates in wide-pink/1.webp. The original photograph stays in place.
// One contour defines both the foreground holdout and its slightly wider repair behind it.
const subject=`M 118 1280
L 123 1200 Q 125 1192 124 1174 Q 121 1132 132 1108 Q 135 1095 130 1065 Q 128 1043 142 1010 L 150 926
C 140 910 134 899 131 860 Q 124 861 109 874 Q 99 880 77 875 Q 68 871 67 854
C 55 844 42 840 35 826 Q 33 819 45 819 Q 56 819 66 830 L 65 811 Q 42 786 60 784 L 64 785 Q 60 778 64 775
C 63 754 63 720 64 703 Q 62 691 66 665 Q 63 642 82 626 Q 86 623 91 609 Q 99 587 116 587 Q 126 588 137 581
C 169 564 207 547 235 536 Q 228 524 234 510 Q 234 504 240 502 Q 225 489 225 476
Q 218 475 221 466 Q 209 467 204 453 L 200 440 Q 191 430 193 413 Q 186 400 187 393 C 181 382 183 362 178 347
Q 166 306 180 266 Q 171 223 200 221 Q 205 187 216 160 Q 227 142 249 133 Q 264 96 294 99
C 305 87 312 77 338 86 Q 359 87 372 94 Q 391 96 401 98 Q 430 91 467 122
Q 475 129 489 130 Q 505 133 507 159 Q 523 176 521 209
C 554 219 545 243 549 267 Q 554 306 548 337 L 541 362 Q 537 391 514 403 Q 504 410 504 424
Q 505 461 490 473 Q 480 483 480 497 Q 475 504 473 506 Q 486 514 481 537
C 504 544 550 566 574 578 Q 600 592 619 641 Q 635 670 636 688 Q 641 732 641 765
Q 642 799 650 828 Q 651 853 658 881 Q 651 903 645 929 Q 650 974 638 1034 Q 630 1107 613 1165 L 618 1185 L 616 1280 Z`

// Wisps and curls matter here, especially against the line on the right.
const strands=`M 213 170 Q 214 131 249 133 M 217 162 Q 210 119 248 126 L 258 121
M 252 126 Q 251 91 294 101 M 274 107 Q 283 76 303 80 M 305 92 Q 309 60 320 81
M 332 85 C 338 62 364 62 375 91 M 338 86 Q 362 70 380 95 M 309 98 C 346 69 364 91 390 97
M 379 97 Q 396 75 406 90 M 444 110 Q 464 66 464 117 M 454 115 Q 471 95 496 112
M 460 114 C 468 95 498 110 497 131 M 484 134 Q 503 125 504 146
M 207 193 Q 199 218 204 230 M 214 179 Q 200 191 201 213 M 201 210 Q 180 215 186 226
M 194 224 Q 182 212 180 235 M 181 244 C 159 213 166 209 187 226 M 188 249 C 186 234 169 228 151 234
M 186 276 C 163 275 163 248 181 256 M 180 266 Q 168 281 173 317 M 174 320 Q 161 306 148 311
M 181 344 Q 155 348 158 365 M 182 354 C 148 348 153 388 184 381 M 193 394 L 165 411
M 188 404 Q 184 418 200 432 M 201 421 Q 196 438 180 452 M 210 430 L 176 456 M 211 467 Q 220 473 226 468`

// Isolate the fine white curls against the field marking. Coordinates are traced at 3×.
const temple=`<g transform="translate(472.23 134.14) scale(.40363)" fill="black" filter="url(#curl)">
  <path d="M66 54 Q99 61 119 117 L130 151 Q113 205 171 216 Q202 254 188 278 L196 358 L195 453 Q191 494 185 507 Q187 543 171 566 Q178 601 159 637 L127 683 L86 711 Z"/>
  <path fill="none" stroke="black" stroke-width="5.6" d="M64 8 Q82 11 101 32 M82 67 Q106 45 129 55 M88 73 Q135 90 119 112
  M108 113 Q125 106 133 112 M121 138 C121 115 131 98 155 94 M126 145 Q133 128 160 132
  M123 140 Q160 171 146 199 M171 151 Q174 175 163 199 M134 193 Q177 195 194 216
  M152 208 Q204 220 191 258 M179 278 Q204 271 215 279 M196 307 Q199 337 186 350
  M186 508 L197 488 M190 504 Q188 539 171 546 M168 559 Q188 559 201 582
  M172 571 Q189 568 181 598 M173 562 Q185 591 148 611 M155 616 Q183 593 184 575
  "/>
  <path d="M139 610 Q182 566 174 611 Q165 670 104 697Z" opacity=".5" filter="url(#soft)"/>
 </g>`

function photoMask(near){
 // At the hand the turf and the subject share a point of contact.
 return `<svg xmlns="http://www.w3.org/2000/svg" width="714" height="1280" viewBox="0 0 714 1280">
 <defs>
 <filter id="feather" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
 <feGaussianBlur stdDeviation="${near?0.68:1.55}"/></filter>
 <filter id="curl" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.85"/></filter>
 <filter id="soft" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3.6"/></filter>
 <filter id="turf" x="-35%" y="-35%" width="170%" height="170%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="8"/></filter>
 <linearGradient id="depth" x1="0" x2="0" y1="0" y2="1">
 <stop offset="0" stop-color="#fff"/><stop offset=".485" stop-color="#fff"/>
 <stop offset=".60" stop-color="#fff" stop-opacity="0"/></linearGradient>
 <mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="714" height="1280">
 <rect width="714" height="1280" fill="${near?'white':'black'}"/>
 <path d="${subject}" stroke-linejoin="round" fill="${near?'black':'white'}" stroke="${near?'black':'white'}" stroke-width="${near ? .65 : 7}" filter="url(#feather)"/>
 ${near ? `${temple}
 <path fill="black" d="M529 333 Q547 383 512 417 Q520 458 487 477 L470 481 483 353Z" filter="url(#soft)"/>
 <path d="${strands}" fill="none" stroke="black" stroke-opacity=".76" stroke-width="1.26"/>` :
 `<path fill="white" filter="url(#turf)" d="M132 274 Q122 195 177 169 Q182 104 237 88 Q263 47 341 42 Q470 37 505 99 Q569 145 571 286 L542 388 Q534 416 506 452 L480 477 174 469 133 401Z"/>`}
 </mask>
 </defs><rect width="714" height="1280" fill="${near?'url(#depth)':'white'}" mask="url(#cut)"/></svg>`
}

export const portraitMasks = {
  'portrait-subject.svg': photoMask(true),
  'portrait-patch.svg': photoMask(false),
}
