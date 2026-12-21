# Di~~ 动画原画记录

- [五只合照](lineup.png)是本版的正面定稿。[边牧、德牧与西高地](dogs/README.md)的正面、侧面和转身原画分别用于待机、走路、换班过渡。兔子的正面和侧面沿用红色羽绒服设定，只有角色右眼有浅色斑。
- [Seedance 原片清单](seedance.json)记录 18 组参考图和视频。程序按地面位移推进走路帧。兔子离场的背身回眸单独编排，停步时双脚固定。
- 敲键时两只爪各有独立的时间轴，分别从低位抬爪回落至原位。头部和静止的一侧沿用坐姿原画。控鼠时使用单独的悬爪循环，头部轻微呼吸，鼠标独立跟随实际位置。
- [白博美](dogs/pomeranian-prototype.png)的六条独立原片分别用于待机、敲键、控鼠、贴地滑入、举爪招呼和滑出。全程保留画面右上方的粉色云朵发卡。滑行时不露脚、不压扁身体。
- [图集](../assets/frames)由本地工具打包。[构建步骤](../docs/usage.md)包含如何重新抽取绿幕素材。

## 历史原画和备选动作

下文保留历次 ImageGen 绘制记录，包含早期未采用的角色和动作。当前生效的角色以五只合照为准。

### 五只狗的正面坐姿

[art/idle-v6.png](../art/idle-v6.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: precise-object-edit
Image 1 is the exact picture to edit. The user wants to SHRINK the ridiculously bulky red jacket and lower body of the bunny on the far right and make its little arms read correctly. KEEP the five lovely front-looking dogs of image 1 completely unchanged. Same image dimensions, background and camera, same characters and new lively colorful eyes. Image 2 is only a loose guide for slim jacket width and the two separate hanging sleeves. Do NOT copy the head, face, eye expressions or feet from image 2.
Edit the final bunny in image 1 only. Preserve its cute little warm brown expressive oval eyes with tiny white catchlights, the white patch over one eye, soft smile, little fur tuft, pink face and two long asymmetrical bent pink ears. Preserve the current small head size exactly. It is the oversized clothing and lower body that need to be MUCH NARROWER.
REDRAW its torso from the neck down. The rabbit is a small slender pet sitting straight up, not a ball or a person. Its outline should be as narrow and delicate as the white Westie sitting immediately beside it. The red winter coat should be about 35 percent NARROWER than it is in image 1. Its width should be about that of the rabbit's face plus just a little on each side (one head width, or around 235 pixels total width on a 2172 px canvas). The bunny must be among the smallest pets. Leave clearly more ivory-colored empty space on BOTH sides of its body. A small low folded red hood behind the shoulders with only a SLIM cream lining beneath its chin. No giant padded collar wrapping around its cheeks. The coat is fitted, a neat simple lightweight red zip-up hooded puffer jacket with two understated quilt seams, a very small gold pull tab and a thin zipper down the center. No big pockets.
Clearly draw TWO SEPARATE long slim red sleeves starting from its shoulders and dropping straight down over the front of the body, slightly bent in at the wrists, slim red cuffs, ending in a pair of small pink bunny paws with a tiny toe crease, side by side with a slim gap, resting on the same baseline as the dogs. Slim chest, slim hips. Two tiny pink hind toes just peeking out alongside. No wide legs sticking out to the sides. Do not inflate the hips, no wide body, no side bulges. Overall silhouette petite. Upright and forward facing without tilting the head.
Use the same clean simple 2D cel drawing with dark cocoa outlines, COMPLETELY FLAT SOLID SINGLE-COLOR fills in the clothes, fur and background. No gradients, no lighting, no shadows. Same very wide 3:1 format, all 6 animals in exactly the same order and color schemes, complete feet, ears and tails in frame. Keep the first five dogs of image 1 and their oval irises intact, ignore the dogs from the second image. No lettering or extra elements.
```

</details>

### 兔子正面表情

[art/rabbit-eyes.png](../art/rabbit-eyes.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: precise-object-edit
Make a two-pose EXPRESSION SHEET of the same rabbit, on an unbroken pale cream backdrop, using IMAGE 1 as the EXACT model. Draw exactly TWO identical copies of the sitting rabbit side by side, completely visible ear to toes. Only the eyes / eyelids should differ between them. Pure flat-color Chinese cartoon cel style, identical clean dark brown lines. Large clear full-body renders, horizontal landscape 1.5:1.
Clean FACE correction on BOTH rabbits: completely REMOVE all SIX tiny dark freckle dots beside the nose (three below each eye), leave ONLY smooth unmarked solid peach-pink cheeks. Zero freckles, zero dots or whisker follicles, no blush. Keep the three actual fine whisker LINES coming out from the left cheek and the three from the right. Preserve the single pale cream oval fur patch surrounding the eye on viewer's LEFT as in image 1. Keep its little pink triangular nose, but close the large open smiling mouth into a very small simple restrained neutral bunny mouth, just a short inverted Y with soft curves. The mood should be cool and understated, wry, not sugary babyish.
EXTREMELY IMPORTANT: Both expressions should use PURE SINGLE INK solid dark brown eyes, NO catchlights, NO white glints, NO whites to the eyeball, NO iris rings or pupils, NO lighter color anywhere inside the eyes, NO gradients, NO glossy anime eyes, NO eyelashes. Relatively small, readable graphic eyes. Both bunnies look directly forward at us with horizontal level gaze.
LEFT rabbit: Match the eye shape from reference 2 only. Quietly unimpressed half-lidded eyes. Each eye is a filled dark chocolate brown lower semicircle hanging just below a crisp, perfectly horizontal dark line which extends slightly past each end of the semicircle. Like two little flat topped dark bowls. No sclera. Small relaxed eyebrow dashes above. No angry scowl. This one has a delightfully deadpan look.
RIGHT rabbit: Match the eye shape from reference 3 only. Simpler naturally attentive open eyes, each eye a completely solid vertical oval of near-black espresso ink about 1.45 times as tall as it is wide, with a thin separate arched line of eyelid above it like reference 3. No pointy eye corners, no stariness and no glints. Neutral calm expression.
References 2 and 3 are EYES ONLY. No people, hair, cats, clothing or text from those pictures. Preserve everything else from the first rabbit: the same salmon-peach skin/fur, outward floppy ear with dark red inside at viewer left and one tall ear at right, the two tiny curved crease lines on the high ear, puffy red winter coat with cream lining and small gold zipper pull, pink paws, the balanced head, body and clothes proportions, the straight-on idle sitting posture. No changes of size between the twins, paws lined up. Solid flat fills throughout without texture or shadows. No captions, no dividing line, no symbols, no red circles or annotations, no logos.
```

</details>

### 兔子背手踱步

[assets/sheets/stroll.png](../assets/sheets/stroll.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept
Asset: a polished transparent 2D animation sprite sheet of EXACTLY EIGHT cels in a 4-column, 2-row perfectly regular grid. Wide landscape aspect ratio 2:1. Square cells, clear margins. Same soft little pink rabbit character as the reference, standing upright walking in PROFILE to the RIGHT with HANDS POLITELY CLASPED BEHIND ITS BACK. Imagine a tiny, well-mannered, aristocratic, slightly mischievous young gentleman out for a stroll, very cute and quietly confident. Head high, chin lifted a tiny bit, shoulders relaxed and back straight, short legs taking small, refined steps. Its secretive little half-smile is barely visible. No one knows what it's plotting. Calm, clever and very charming.
A continuing sequential WALK CYCLE, one single little step at a time. All eight views should MATCH EXACTLY, same size and shapes. Body upright, shown from the side with its face in three-quarter toward the right edge of the image in EVERY single cel, stationary upper body at the same height with minimal bobbing. All forepaws kept behind the lower back, never making a fist. Both soft pudgy PINK hind feet visible under jacket taking small graceful steps, HEEL TO TOE, one foot always on the ground. Small round light pink cotton tail peeks out behind the jacket. Each frame should have a new position of the two stepping feet, no marching. The ears sway slightly with a subtle delay. No running, no kung fu, no jumping, no action poses, no shoes, no ground, no effects.
Design: EXACTLY match the bunny in image 1 LEFT, a young soft round-headed bunny, salmon peach pink with a pale cream fur patch around its visible eye, adorable slightly fluffy cheeks with simple whiskers but NO FRECKLES. Match its monochrome deep chocolate half-lidded eyes with a level horizontal top lid and small rounded bowl underneath each lid, no glints. Eyebrows relaxed not angry. Small soft wry closed smile, no open mouth. One ear rises high with a curved soft tip, the other ear hangs back with dark red inside. Long ears kept softly curved and relaxed. Red puffy winter coat with gold zip, small pockets on sides, cream hood lining. Keep its short, rounded plush proportions, no human body, no long legs. Clean warm cocoa outline, flat pure single color fills, no shading, texture or gradients.
TOP ROW: 4 walking frames to the RIGHT. 1 near foot touching with heel just in front, far foot behind on its toes. 2 weight settles onto near foot, far heel lifts. 3 feet passing, near foot flat, far foot just lifted alongside. 4 far foot takes its own small forward step.
BOTTOM ROW: 4 more walking frames to the RIGHT, from the other leg. 5 far foot touching in front, near foot behind on its toes. 6 near foot lifts heel and slides forward. 7 near foot passes the planted leg. 8 near foot takes small forward step.
Exactly four separate bunnies per row by two rows, 8 in total. Identical scale and camera. All ears and feet fully visible. Genuine transparent background; no floor, shadows, text, numbers, grid lines, symbols or props.
```

</details>

### 兔子停步、掩笑和行礼

[assets/sheets/manners.png](../assets/sheets/manners.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept
Asset: an animator's 4 columns by 2 rows TRANSPARENT sprite sheet of eight full body cels of this very same little gentlemanly peach-pink rabbit from image 1. Aspect ratio 2:1 landscape. Eight individual equally spaced drawings on a regular grid (four across, two down), no touching, all ears and feet within the cells, transparent empty background. Exactly match the scale, line, model, same peach fur, red quilted winter coat cream-lined hood with little gold zipper, white patch around the near eye, short whiskers with no dots, one ear flopped back with red inside and one ear bent up. Flat warm cocoa ink outlines. Simple unshaded blocks of solid color. No gradients, texture, motion lines, words, effects, or symbols.
We need an ACTING SEQUENCE of very subtle changes of facial expression from polite composure to a beautifully smug, knowing, mischievous little sideways smirk. Adorable and smart. Its confidence and sense of superiority are effortless. Body language stays small, refined and upright. No fists. The half-lidded eyes are SOLID dark brown crescents capped by a short horizontal straight eyelid ink line as in the reference. No white sparkles.
TOP ROW: four frames of the bunny STANDING STILL with both little hands behind its back, in three-quarter view facing the RIGHT just like the walking reference. Both feet neatly planted side by side. Body stays the same in every frame, ears subtly shift.
1. Straightening up from the walk, chin up, perfectly composed eyes half open and mouth neutral.
2. Slight lift of a SINGLE eyebrow. Head inclines very slightly forward, eyes lower a little, one corner of the mouth curves up.
3. A distinctly VISIBLE CROOKED SMIRK, one corner of the mouth curls high on one side, raised eyebrow, knowing wicked little sideways half-smile, half lidded eyes, chin up. Emphasise how clearly the mouth changes.
4. Closes both eyes smugly for just an instant, gently lifts chin with a small sly smile and one paw courteously covers the corner of mouth to hide a quiet chuckle.
BOTTOM ROW: 4 separate gracious gestures, full bodies standing.
5. Extends one open soft paw politely towards screen RIGHT in an elegant 'after you' gesture to let someone pass. Other hand behind back. Raised eyebrow, knowing smirk.
6. A slight, precise polite bow toward the RIGHT, eyes gently closed, one paw over chest, one paw behind back. Upright, NOT crouching.
7. Turned to walk away toward the right of picture, the rabbit glances BACK LEFT over its shoulder, eyes half-lidded and mischievous grin, hands behind back. The back of its hood and little round pom-pom tail visible.
8. The same rabbit sitting directly facing the CAMERA with both front paws on ground like the LEFT bunny in reference image 2, one raised eyebrow, a pronounced sly crooked smile.
Tiny cute proportions. No anger, no people, no props, no accessories, no huge movements. Keep a minimum empty margin around each. Transparent background.
```

</details>

### 兔子起身与回望

[assets/sheets/turn.png](../assets/sheets/turn.png)

第一排第二格是旧稿，打包时由下方的并脚原画替换。当前使用的八张动作见[运行图集](../assets/frames/turn.png)。

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept. Make a second 4x2, wide landscape 2:1, transparent animation production sheet of the SAME little rabbit actor for a refined change of shift. Match the FIRST sheet size, proportions, clean flat block colors, warm dark outline, his little hands behind his back, red fitted down jacket, tiny gold zipper, cream hood lining. Peach pink fur. No dots or freckles. One ear folded and one ear standing, same design. Use the second image as seated model. Use identical ink and colors in every cell. Half-lidded solid dark eyes, sly but courteous, NO angry eyebrows. Nothing dramatic. WE NEED EXACTLY EIGHT FREESTANDING SEPARATE WHOLE-BODY IMAGES on a regular grid. All cels separated by space, no touching, complete ears and feet.
TOP ROW: key frames to allow this rabbit to rise gracefully to his feet. Exactly front-facing for all these four. His droopy ear goes to our left, tall ear on our right, pale ivory patch over the viewer's LEFT eye.
1: Sitting upright BOTH front paws resting on floor, a subtle crooked cold smile, half-lidded eyes as in bottom right of the first sheet.
2: Just starting to stand from that seat, knees bent in a half squat but graceful, paws leaving ground, both eyes closed, smooth little smile.
3: Standing on two legs, feet close together, precisely front facing, both paws tidying his jacket collar, half open eyes.
4: Standing facing directly front, legs straight feet together, both paws neatly behind his back, eyes half open, mouth neutral.
BOTTOM ROW is for an elegant exit.
5: Standing in three quarters angled LEFT, nose toward viewer's LEFT. One paw to chest with a small polite bow, closed eyes.
6: Standing, in three-quarters view facing LEFT and looking screen left. Both hands behind back. Slightly lifted chin, smug smile.
7: NOW, body is TURNED AWAY FROM CAMERA, rabbit WALKING AWAY TOWARD SCREEN RIGHT, tail and back of his coat facing us, head turning OVER THE SHOULDER to look BACK AT US TOWARD THE LEFT, sly smirk. We see his back AND his eyes. Short step, feet pointed right.
8: BACK THREE QUARTER VIEW of rabbit walking away to the right, visible fluffy pompom tail, back of hood, hands folded neatly BEHIND HIS BACK. Nose pointed right as he turns to leave.
Do NOT mirror the first image, draw these new acting poses. Center and register each drawing at feet. No text, props, scenery, shadows, glow, texture or shading. Transparent background.
```

</details>

### 兔子背手回头单图

[白底高清 PNG](rabbit-lookback-hd.png)（1145 × 1374）

参考[回望图集](../assets/frames/turn.png)第二排第三格和用户提供的白底截图，单独绘制全身回头图。动画继续使用原帧。

<details>
<summary>内置 ImageGen 高清单图提示词</summary>

```text
Precision high-resolution restoration of a single original 2D animation drawing, for a clean standalone PNG. The FIRST image is the exact source cel. The SECOND image is the intended white background, size within the canvas and framing of that SAME pose. Output ONE isolated full-body illustration on a perfectly plain matte pure white background, portrait 5:6, highest resolution. Enlarge and carefully restore that exact single drawing, with clean, continuous, smooth antialiased ink contours and crisp uniform color fills. It should look like the original master artwork before being reduced for a small sprite. Strictly trace and preserve the silhouette, facial features, anatomy, pose, spacing and proportions of the first image. Do not reinvent, embellish, or mirror anything. The standing bunny from the first picture is the entire picture, with fully visible tips of both ears, all whiskers and both feet, a small but definite white margin above and below, and white margins on both sides. Center the drawing horizontally as in the second image.
The compact light peach-pink rabbit in a cranberry red puffer jacket walks gracefully to the RIGHT of the image, seen three-quarters from BEHIND, turning his head to glance back at us with a tiny restrained mischievous closed-mouth smile. Keep the precise expression: two half-lidded solid espresso brown eyes with simple slightly sloping straight upper lid strokes, the far eye smaller. No separate eyebrows. A SINGLE flat pale cream oval of fur around ONLY the eye on the viewer's LEFT, just as drawn. No pale patch or white rim around the eye on the viewer's right. Tiny coral triangular nose, no connecting vertical stroke, tiny dark curved smile, three short fine whisker lines on either cheek. The long drooping ear extends out toward the viewer's LEFT, with its crimson inside and peach outer fold. One tall ear on the viewer's RIGHT curves toward the left at its round tip with two small dark creases.
Match the exact downward folded red hood across the upper back, narrow cream lining, smooth red sleeves and small outlined rectangular side pocket of the reference. The two rounded little peach front paws are resting NEXT TO EACH OTHER BEHIND THE BACK just above the fluffy round scalloped pale peach pom-pom tail. Exactly two arms and two front paws total. One compact hind leg steps forward toward our right with the toe lifted, the other steps back left. No extra limbs, no visible front zipper as we are seeing the back. Do not change the pose or feet. Use the same restrained, warm deep brown ink of slightly varied weights, the same compact rounded shapes, flat solid single-color peach pink fur and paws, clean flat red, cream and dark brown. No color mottling or highlights on the paws. No gradients, painterly shading, fur texture, brush noise, roughness, realism, light effects, shadows, background objects, ground line, text, labels, watermark or frame. Exactly the one supplied rabbit drawing on clean white, no second copy.
```

</details>

### 兔子并脚起身

[新版过渡原画](../assets/sheets/rise.png) · [起身与落座半速回放](rabbit-rise.gif)

沿用闭眼和两只前爪自然下垂的动作。后脚收到拉链正下方，外套遮住膝盖。起身和落座共用这一帧。打包时按相同头宽等比缩放，站立的三个正面姿势都用两脚交界处定位。回放截取实际换班动作，隐藏搭档和键盘以便检查脚底。

<details>
<summary>内置 ImageGen 修订提示词</summary>

```text
Use case: edit one specific transparent animation cel. Draw ONE complete rabbit in portrait format. Keep the FIRST supplied image absolutely identical from the ear tips through the red jacket, both dangling pink front paws, elbows and the entire hem, including the face, closed eyes with only ONE ivory patch behind the viewer's LEFT eye, whiskers, ear angles and expression. The single requested correction: replace only the hind legs and feet below the jacket. This is an in-between frame where the bunny has already gathered his feet TOGETHER directly beneath the zipper and has just begun to rise. He looks prim, tidy and poised. Both knees are INVISIBLE inside the little jacket. All we see sticking out from underneath the rounded red hem are TWO SMALL MATCHED PEACH PINK FEET, placed right up against each other in the center, inner edges TOUCHING on the central zipper line. The tops of both feet tuck UP behind the hem. Two round compact paws with tiny toe lines pointing straight toward the viewer. A single straight vertical dark ink seam between the two touching feet. Together the pair of feet spans about 60 percent of the jacket width, narrower than the jacket. NO visible bent legs, no curved knees or haunches, no toes pointing outward, NO empty gap between feet, no squat. The SECOND image is ONLY a leg reference: look at the straight close-set feet of the THIRD drawing in its top row. Draw those same feet but tuck them a little higher under the coat, with just the rounded toe ends showing. Keep the eyes CLOSED and the 2 front paws hanging naturally over the red hem at the same height and same place as in the FIRST image. Do not move the arms. Do not touch the collar. Keep the first image's ink weight, proportions and warm peach, red and cream flat colors. Isolated clean 2D cel. Centered on a completely transparent background, no frame, no paper, no annotations, no shadows. Exactly one bunny, full height from ear to feet.
```

</details>

### 兔子理衣领的备选动作

[修正后的三帧原画](rabbit-collar.png) · [细袖线透明底稿](../assets/sheets/collar.png)

前两张坐姿中，画面左侧的前爪撑地，右侧的前爪扶住拉链。扶领侧的袖子止于胸前，下方只露出外套口袋和一只后脚。这组是独立的备选稿。正式起身和落座继续使用上面的并脚过渡帧。

两张坐姿的下摆都收成窄弧边。撑地的一侧从肩膀到手腕逐渐收细，袖子中间用两笔细暗红线表现绗缝。用 `node tools/proof.cjs` 导出时，三帧前后爪统一沿用原稿脸颊的桃粉色（`#FCB1A8`）平涂，保留趾缝和深色外轮廓。

<details>
<summary>内置 ImageGen 起稿与修订提示词</summary>

```text
Use case: production animation key drawings for a 2D desktop pet. We need ONE transparent wide landscape sprite sheet, THREE consecutive polished full-body drawings of the SAME little pink rabbit from the reference images, a single horizontal row of THREE, no other objects or marks. The exact pose silhouette of the reference's seated rabbit, palette, compact proportions, whiskers, expression and clean rounded dark auburn ink are vital. Study the first image as model sheet. Study the second reference's very LAST cel as the seat, and its back-straight standing poses as the size of standing legs. Make three NEW separate drawings linking sitting and standing with ONE small, elegant gesture, as if calmly straightening the lapel of his little jacket. Face the viewer in ALL THREE. His weight is balanced and his chin slightly dipped, self-assured and quietly mischievous. Frame silhouettes like clean animation cels, minimal flat solid color fills, no gradients, NO 3D. This is a very subtle movement.
LEFT cel 1: sitting all the way down as in the first reference, rump resting ON ground, little back feet folded neatly at his sides, not standing. Viewer-left arm almost straight down with the tiny pink paw planted on the floor in front of him, supporting his weight. Viewer-right elbow bent, that paw halfway lifted across his chest toward the tiny zipper. Subtle lowered half-lidded gaze, slight closed-mouth smirk.
MIDDLE cel 2: a very graceful seated nod. Still fully seated, tiny feet tucked close, near-identical silhouette to the left pose. Viewer-left paw still planted at floor level. The other little paw just touches the cream collar by the zipper at his throat. His head bows very slightly, eyes gently CLOSED in two simple ink curves. A very slight self-satisfied smile. Relaxed, sweet and cool, the height of good manners.
RIGHT cel 3: now fully standing front-on with his two LITTLE feet neatly SIDE BY SIDE, no gap or bent knees. Short straight legs. The same viewer-right paw still at his cream collar at the top of the gold zipper. The viewer-left paw now tucked discreetly behind the back. Upright compact silhouette. The same little sly half-lidded eyes, relaxed calm brows, a subtle closed-mouth smile.
Extremely important in ALL THREE: a single ivory oval fur marking around ONLY the eye on the viewer's LEFT, including the closed eye. The eye on the viewer's RIGHT has plain peach fur with no light ring or patch. Exactly one high upright ear bends gently toward the left at its tip, on the viewer's RIGHT. The other long ear flops sideways to the viewer's LEFT showing a crimson inner ear. Plain peach pink face, black-brown simple eyes, very small coral nose, short whiskers only. No freckles. No blush. Rich cranberry red down puffer WITH SLEEVES, cream lining at the neck, tiny golden zipper tab. Rounded tiny pink paws with no human fingers. NO legs spread apart, no squat, no crouching on two legs, no human knees, absolutely NO dangling paired fists. No accessories or decorations. All THREE are isolated, complete from ear tips to toes at the SAME SCALE, identical head sizes and shapes, each with generous transparent gaps, feet on the same baseline, no shadows or lines at their feet. No grid, text, borders or labels. Transparent alpha background.
```

```text
Edit this exact transparent three-pose rabbit sprite sheet. A small anatomical cleanup is essential. Keep the drawing unchanged EVERYWHERE except the lower part of the red jacket in the LEFT and MIDDLE poses. In those seated poses the bunny is using ONE of his front paws to touch his collar. The artist accidentally drew this paw a second time on the floor in both the first and second poses.
In pose 1 and pose 2: ERASE completely the extra small round pink paw immediately to the viewer's RIGHT of the vertical gold zipper at floor level, and ERASE the little red cuff and the orphaned red lower arm right above that paw. Fill this area with the continuous quilted red jacket front, including its bottom hem, so the right half beneath the raised elbow is ONLY the body of the zipped jacket, the small slim pocket, and the edge of the pink haunch under the jacket. At ground level we must see THREE pink shapes per seated pose: a wide hind foot on the left, ONE little round front paw on the left side of the zipper, a wide hind foot on the right. Under the right pocket the wide rear foot can curve in a little to fill the space. Only ONE arm goes down to the ground. Keep the other front paw raised at the gold zipper in both seated poses. Fix both poses the same way. No new forelegs or paws between them.
Keep all three faces, collars, eyebrows, ears, eye patches, dark red ink, placement, dimensions, flat colors, body sizes, and transparency as they are. Keep the rightmost standing drawing completely unchanged. No lettering, no background, no shadows. Keep the full sheet with all three drawings.
```

</details>

<details>
<summary>内置 ImageGen 下摆与爪色修订提示词</summary>

```text
Use case: precision clean-up of a transparent 2D animation sprite sheet. The first input is the complete production sheet to be edited. Keep the same canvas, layout, order, and proportions. The second input is ONLY a markup showing where to correct the first two seated drawings. The red and yellow circles in it are NOT part of the art. Do not include any markings, text or background.
Make these two surgical corrections on the original sheet:
1. Re-ink all the little pink paws and feet as perfectly solid, smooth, matte, single-color peach pink, the same warm light peach as the face, RGB #FEBEAF. Flat animation paint sealed inside the existing brown outlines. Absolutely uniform color right out to the ink. Remove ALL cloudy shading, translucent streaks, little white or light-pink spots, pale highlights, texture and paper grain from the paws and the larger hind feet. Retain only the dark smooth outlines and short, clean toe separation lines. The front paw holding the zipper is solid peach too. Keep every toe the same peach.
2. In BOTH seated poses, the bottom red waistband of the jacket is too broad, tall and boxy between the grounded paw and the hind foot. Tailor ONLY the very bottom edge. REMOVE that wide lower red horizontal stripe, replace it by a very slim curved red hem binding, about ONE THIRD of its previous thickness (only one fine seam just above the dark outer edge). Tuck the edge up a bit so it ends above the tips of the feet. Gently taper the bottom corners of the puffer inward and let the inside edge of the pink hind foot on the viewer's RIGHT meet the jacket a little closer to the zipper. The small bit of exposed hem below the zip is visibly shorter side-to-side as well as thinner, a light curved edge, not a heavy belt. Keep the chest, upper quilting, little pocket and cream zipper. Keep a natural seamless silhouette where the seated body rests on the floor. Do not introduce any extra stripes or details.
Anatomy lock: the seated poses each have just TWO arms total. The viewer-left paw planted in front of the body, the viewer-right paw raised to the collar. On the ground there are exactly THREE shapes, two hind feet plus only ONE small front paw. Nothing else at the bottom of the zipper. Do NOT add a duplicate paw. The standing cel keeps the two feet touching and knees together. Please preserve the three individual poses and faces precisely, especially the single pale patch behind ONLY the viewer-left eye, eye expressions and asymmetrical ear shapes. Unchanged line weight, rich warm dark-brown ink, flat solid red jacket, no gradients, no cast shadows. Output exactly the original three full-body rabbits, same row layout, entire ears and paws in frame. Completely transparent alpha background.
```

</details>

<details>
<summary>内置 ImageGen 袖子修订提示词</summary>

```text
Precisely edit only the targeted sleeve of the first two seated drawings on this existing transparent 2D animation sprite sheet. First image = the source. Second image = location guide showing the two yellow circles on the standing-on-the-floor sleeve at viewer LEFT of each seated bunny. The yellow markings must NOT appear in the new art.
The problem is the sleeve resembles a column of three fat round balls, with heavy dark arcs like thick borders between each padded section. Give both seated drawings a lighter, daintier, more natural puffer sleeve from the same shoulder to the exact same planted pink paw. REDRAW ONLY THAT SLEEVE. Keep a clean continuous softly tapered outer contour, about 15% slimmer in the forearm than the original, subtly narrowing toward the wrist. The red sleeve should look like a single graceful sleeve. Give it exactly two delicate narrow curved horizontal stitching marks at elbow and forearm, thin and shallow, like a relaxed crease across the red fabric. Crucially these INTERIOR STITCH LINES should be extremely fine, 1/3 of the thickness of the outer dark outline, light warm darker RED ink only slightly darker than the jacket, and subtly tapering before the edges. Very shallow arcs, no deep dark full-width outlines, no round stacked pillow shapes or pinched joins at the elbow. A tiny simple red cuff immediately above the supporting paw. A fine single stroke for the cuff. Preserve just the suggestion of soft quilting for a warm, not bulky, puffer. The sleeve should match exactly in the first and second pose. Preserve all other details of the two characters including poses, fluffy head and ears, one ivory eye patch ONLY on the viewer-left, the two different sly expressions, small holding paw by the gold zipper, pocket, narrow lower hem, exactly two pink front paws total (one at collar, one on floor) and two hind feet. Preserve the flat, smooth single-shade pink paw color and the existing colors with no gradient or texture. The third standing figure should stay exactly as it is.
This is a highly localized edit. Match original placement, style, character scale, layout, aspect ratio and transparent alpha background EXACTLY. Please output a horizontal row of exactly the original THREE full rabbits with complete heads, ears and paws as the first image. NO yellow circles or annotations. No grid. No shadows. No second row, no text, no cropping.
```

</details>

### 五只狗行走

[assets/sheets/trot.png](../assets/sheets/trot.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept
A transparent sprite sheet for an animated desktop companion. 4 COLUMNS x 5 ROWS, twenty full-body game cels on a very clear regular spaced grid, PORTRAIT orientation width 4 : height 5. Draw only the five little dogs in the first image. Ignore the rabbit entirely. EACH ROW features ONE and the same breed, EACH COLUMN one different walk pose. All dogs are confidently WALKING toward the viewer's RIGHT on FOUR legs, entire side view, heads on right, tails on left. Not sitting, not upright. Consistent camera and dog size within a row; each cell square, all characters completely separated with ample transparent margin.
Row 1: FOUR golden retrievers from image, honey gold fur and caramel floppy ears, turquoise eyes, cream bib, long feathered yellow tail.
Row 2: FOUR fluffy orange Pomeranians, lavender eyes, big winter cream ruff, little legs, perky fluffy CURLED orange and cream tail.
Row 3: FOUR dark charcoal and white border collies, green eyes, white nose blaze and socks, one tipped ear, white tipped dark tail.
Row 4: FOUR tan German shepherds with dark upright ears, yellow eyes, dark forehead and muzzle, black saddle and entire tail BROWN.
Row 5: FOUR little white Westies, blue eyes, fluffy round cheeks, short pointed ears, short upright white tail and stout legs.
Important: in every row show a full walk cycle in 4 DIFFERENT poses, all four cels fully in profile, traveling right. COLUMN 1 (contact): near front leg forward and near hind leg back, legs apart, ONE paw touches the ground in front. COLUMN 2 (passing): near front paw flat directly under chest, far paw bent, legs passing under body, head a little down. COLUMN 3 (opposite contact): near front leg extended back and near hind leg forward, opposite pair stretch out at ends, head up. COLUMN 4 (opposite passing): near front paw bent and raised about to take next step, tail raised. Each pose has FOUR correct dog legs.
Match the reference simple 2D animated series style: adorable puppies with oversized rounded heads, simple soft bodies, simple graphic oval eyes with colored irises, dark pupils and a tiny white reflection. Minimal lines, solid flat single color fills, dark cocoa clean outlines. Absolutely no fur texture, shadows, writing, numerals, grid lines, motion lines, or environment. Leave space between sprites on ALL sides; full noses, feet and tails visible. 4 across 5 down. Transparent background.
```

</details>

### 五只狗互相打招呼

[assets/sheets/react.png](../assets/sheets/react.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept
Edit this animation atlas of 5 breeds of dogs, changing only their poses to make the REACTION and TURN cels for their dialogue. Keep the same layout, style, original colors, scale and species as IMAGE 1. Exactly FOUR COLUMNS by FIVE ROWS, twenty individual full-body 2D animation cels in a regular portrait 4:5 sprite sheet. Same spacing, same sizes within a row. Leave clear transparent margins around every individual drawing, paws, ears and tails never touch another cell. Match the simple ink outlines and PURE FLAT SOLID FILLS of the original, no shading or glows. No cat, no rabbit, no effects, no letters, no ground or shadows. Only dogs.
Each row: ONE exact breed, four cels of it in DIFFERENT POSES.
COLUMN 1: dog SITTING in THREE QUARTER VIEW facing to the right like it is turning from looking at camera towards the right, head lifted in curiosity.
COLUMN 2: Dog standing fully SIDE ON, nose pointed RIGHT, curious crouch, front paws stretched ahead, hind legs straight with butt in air, play bow. Investigating another animal with nose.
COLUMN 3: still facing RIGHT in profile, dog astonished and leaning back onto its rump, one paw lifted toward chest in surprise, eyes open wide, little round 'o' mouth as if being politely asked to get out of the way. SMALL reaction, no drama.
COLUMN 4: On all fours, standing THREE QUARTER TURN toward camera, rump behind and tail visible, one forepaw stepping toward camera, happy and relaxed, eyes gently closed.
ROWS exactly as in image 1. Row 1 honey golden retriever caramel floppy ears, turquoise eyes. Row 2 orange Pomeranian with violet eyes, bushy curled cream tail and big cream mane. Row 3 charcoal black and white Border Collie green eyes white socks and blaze. Row 4 German shepherd, yellow eyes, tan and black saddle with entirely warm brown tail. Row 5 fluffy pure white little Westie with sky-blue eyes. Keep dogs SMALL AND CUTE and precisely on model. Keep consistent 4 columns and 5 rows. Transparent background.
```

</details>

### 五只狗敲键盘

[assets/sheets/type.png](../assets/sheets/type.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept. Make production art for this small desktop keyboard pet. EDIT the first five DOG characters from the first provided model sheet to make crisp clean animation cels. Ignore the small rabbit in that lineup. Second image is the exact layout reference ONLY. Create a genuinely transparent 4:5 portrait sprite sheet, no writing. Exactly FOUR columns and FIVE rows (20 separate whole-body sitting dogs), one dog breed per row. DO NOT INCLUDE ANY RABBITS. Each cel an individual unclipped full body centered in an equal rectangular cell with clear transparent space all around it. All 20 dogs face directly toward the viewer with both eyes visible. ALL ARE SEATED as if about to tap on an invisible keyboard directly in front of them, tails resting on ground. Strict consistency of head, silhouette and gaze within a row. Ink contours even dark chocolate with clean single flat solid color fill per color block. NO glossy sparkles, no shading, no effects, ground, text, keyboards, objects or shadows.
ROW 1: Honey golden retriever, caramel long floppy ears, teal oval eyes with dark pupils, cream bib, tiny pink tongue. ROW 2: tiny orange fluffy Pomeranian with big cream bib, little triangle ears, violet eyes, curled tail. ROW 3: charcoal and white long fur Border Collie with green eyes, a white nose blaze, white sock paws, ONE folded ear. ROW 4: German Shepherd with yellow eyes, tan, black cap, saddle back, black muzzle, prominent tall upright ears and plain brown tail. ROW 5: pure white fluffy West Highland white terrier, small upright ears, light blue eyes. Use models in the FIRST ref for color and proportions.
COLUMN 1: Facing camera sitting, smiling, eyes OPEN. BOTH forelegs held up with two paws lifted in front of chest, paws curled downward like just above a piano.
COLUMN 2: eyes open. SAME pose EXCEPT paw on viewer's LEFT reaches DOWN AND OUT FORWARD low and extends to touch an invisible keyboard, other paw curled up in air at chest.
COLUMN 3: SAME pose except paw on viewer's RIGHT is extended DOWN AND FORWARD to ground with the other paw held UP. Opposite of col 2!
COLUMN 4: both front paws reaching straight down in classic upright seated pose, both eyes softly CLOSED for a blink. Try very hard to keep each row perfectly on model including identical faces. All 20 faces exactly front facing, sitting. Keep all tails fully visible. No keyboard, no props.
```

</details>

### 五只狗抬爪

[assets/sheets/reach.png](../assets/sheets/reach.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept
Make the NEXT sprite sheet of the same dogs, exactly on-model using the supplied sprite atlas. They are reaching one forepaw DIAGONALLY DOWN TOWARD THE LOWER LEFT of the picture, as if using a computer mouse that is OFFSCREEN. Draw only the dogs. Fully transparent PNG. Exactly 3 columns by 5 rows, 15 drawings. Vertical sheet 4:5, each cell is WIDER THAN TALL to fit the long outstretched paw. No labels or decoration. No motion lines, no glow or shadows. Each cel has a margin of completely transparent space. Clean pure flat fills and cocoa ink, match the eyes and colors. Do not change the breed order. Never crop an ear, tail or paw.
All five rows have this animation: the dog stays SITTING ON ITS BOTTOM, hindquarters on the RIGHT, straight other foreleg planted at the right. It leans far LEFT to reach with the near front paw, which is extended all the way diagonally down-left, palm facing floor. Eyes looking down-left. Both eyes can be seen in 3/4 view. The paw must be empty. No objects or props at all.
Column 1: start leaning to the left, dog looking down left, one bent front leg lifted in the air reaching outward to lower left.
Column 2: leaning left from the waist about 35 degrees, one leg stretched FAR out diagonally left paw flat on floor as far left as possible, leftmost point in the silhouette is the paw, as though firmly pressing the floor with the left paw. Slightly bent elbow, clear negative space separating this leg from the other straight leg.
Column 3: same stretch but reaching even further left, with a lowered shoulder and closed smiling eyes, pushing an invisible object AWAY. Feet still sit neatly.
ROW 1: Honey golden retriever caramel floppy ears, teal eyes, little tongue. ROW 2: little fluffy orange Pomeranian, cream mane and curled cream tail, purple eyes. ROW 3: charcoal and white Border Collie, green eyes, white socks and forehead blaze, one ear folded. ROW 4: Tan German Shepherd, black cap and saddle, two upright ears, yellow eyes, entirely warm brown tail, tan paws. ROW 5: pure white fluffy Westie, small triangular ears, light blue eyes.
No extra animals. DO NOT draw a computer, keyboard, desk, mouse, ball or other props.
```

</details>

### 兔子敲键盘与抬爪

[assets/sheets/work.png](../assets/sheets/work.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept. Draw production-ready animation cels for the desktop companion, using the EXACT small pink RABBIT in red coat from the FIRST model sheet. He sits at a keyboard, but show ONLY the rabbit on a transparent background, just like the dogs' poses in the second and third sprite sheets. No dog, no props. 8 full-body drawings in a precise 4 columns and 2 rows LANDSCAPE 2:1 animation sheet, blank space between drawings so they do not touch. Each cell SQUARE, complete feet and long ears, no cropping. Peach pink fur, ivory round spot over screen-left eye, one ear rising tall on screen-right and one ear flopping over to screen-left with deep red inside, short whiskers, NO dots, NO freckles. Fitted dark red puffer jacket with pale gold hood lining and tiny golden zipper. Keep his dignified, quietly mischievous temperament, simple mouth. Solid dark brown oval eyes without shine or whites. Flat clean ink outlines and unshaded single-colour blocks.
All eight cels are seated, short hind feet tucked neatly to the sides. Top row is the right rabbit in reference 1, precisely front-facing, vertical black-brown ovals for eyes. Keep rabbit exactly on model in all frames, SAME size, pose and ears.
Top row, column 1: like the typing dogs in reference 2: two little sleeved forepaws LIFTED to chest, paws bent down, ready to type on invisible keyboard. Column 2: ONE arm lowered forward and down, screen-left paw tapping the floor, other paw LIFTED. Column 3: opposite paw, screen-right paw tapping the floor, other paw LIFTED. Column 4: BOTH forepaws on floor together at rest, BOTH eyes gently CLOSED with gentle horizontal curves, blinking.
Bottom row, columns 1-3: reaching DOWN diagonally LEFT exactly like the dogs in reference 3, reaching for an invisible mouse. Column 1: seated, beginning to lean left, looking down-left, one sleeve lifted. Column 2: seated leaning FAR LEFT with screen-left forepaw and red sleeve stretched out very far down left to the floor, remaining paw supporting weight. Column 3: same, but reaches even farther LEFT, eyes closed with tiny smug smile. Column 4: upright, centered, exactly like the LEFT rabbit in first image with solid half-lidded brown eyes, but with a very subtle sly smirk, both paws together on floor.
Transparent background. No desks, devices, symbols, other props, shading, glow, shadows nor letters.
```

</details>

### 兔子右眼白斑校色参考

[assets/sheets/mark.png](../assets/sheets/mark.png)

<details>
<summary>ImageGen 提示词</summary>

```text
Use case: stylized-concept. Edit the first supplied image's rabbit. Create one isolated production sprite of just the full-body rabbit doing THAT EXACT same polite 'after you' gesture with his open forward paw, near paw behind his back and chin level, looking to the right with exactly the same very slight sly crooked smile. Match the first image's standing rabbit outlines and silhouette closely. Second supplied image is the reference for the ONE asymmetrical fur marking around ONE eye only.
CRITICAL SINGLE EDIT: his face must have exactly ONE round ivory white PATCH OF FUR behind his anatomical RIGHT eye, which is the larger eye on the LEFT OF THE PICTURE, on the same side as the FLOPPY EAR. Make this one warm white oval patch clearly visible, behind this larger dark half-lidded eye. The other eye on the RIGHT SIDE OF THE PICTURE is simply a solid dark brown half-disc and a horizontal ink line placed DIRECTLY ON SOLID PEACH-PINK FUR, from the brow to the cheek the color there is ONLY pink. Absolutely NO white or pale rim or sclera around this second eye. Both eyes solid dark chocolate with short lashes-free lids and little raised brows. No eye shine, no dots, no freckles, no blush. No fierce expression.
Match the upright rabbit from image ONE. Warm salmon peach flat fur, gentle cheek tufts, tiny whiskers, only one ear upright (on our right), only one folded to our left, red ear interior, fitted dark red quilted puffer jacket cream lined hood golden zipper, chocolate ink outlines. Clean SINGLE FLAT SOLID COLORS like traditional flat cel animation, no shading. Full portrait artwork centered with blank margin. NO text, no dog, background or other objects, no ground or shadow. Transparent background.
```

</details>
