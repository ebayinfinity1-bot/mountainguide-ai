export interface FirstAidCard {
  id: string;
  titleKey: string;
  steps: Record<'en' | 'bs' | 'de' | 'fr' | 'es', [string, string, string]>;
}

export const firstAidCards: FirstAidCard[] = [
  {
    id: 'hypothermia',
    titleKey: 'hypothermia',
    steps: {
      en: [
        'Recognize: shivering, slurred speech, clumsy movement, confusion. Get the person off wind and out of wet clothes immediately.',
        'Warm the core: insulated layers, hat, dry base, warm sweet drinks if fully alert. Share body heat in a sleeping bag if available.',
        'Never rub limbs or give alcohol. Handle gently — even walking can trigger cardiac arrest. Evacuate; call rescue if no improvement.',
      ],
      bs: [
        'Prepoznajte: drhtavica, nerazgovijetan govor, nespretnost, konfuzija. Odmaknite osobu sa vjetra i skinite mokru odjeću odmah.',
        'Zagrijte tijelo: topla slojeva odjeće, kapa, suha podstavka, topli slatki napici ako je osoba potpuno svjesna. Dijelite tjelesnu toplinu u spavaćoj vreći ako je moguće.',
        'Nikad ne trljajte udove i ne dajte alkohol. Postupajte nježno — čak i hodanje može izazvati zastoja srca. Evakuirajte; pozovite spašavanje ako nema poboljšanja.',
      ],
      de: [
        'Erkennen: Zittern, verwaschene Sprache, ungeschickte Bewegungen, Verwirrtheit. Person sofort aus Wind und nasser Kleidung bringen.',
        'Kern wärmen: isolierende Schichten, Mütze, trockene Basisschicht, warme süße Getränke bei vollem Bewusstsein. Körperwärte im Schlafsack teilen, falls möglich.',
        'Nie Gliedmaßen reiben oder Alkohol geben. Behutsam handhaben — schon Gehen kann Herzstillstand auslösen. Evakuieren; Rettung rufen ohne Besserung.',
      ],
      fr: [
        'Reconnaître : frissons, parole confuse, gestes maladroits, confusion. Mettre la personne à l’abri du vent et retirer les vêtements mouillés immédiatement.',
        'Réchauffer le centre : couches isolantes, bonnet, sous-vêtements secs, boissons sucrées chaudes si pleinement conscient(e). Partager la chaleur dans un sac de couchage si possible.',
        'Ne jamais frotter les membres ni donner d’alcool. Manipuler doucement — même marcher peut provoquer un arrêt cardiaque. Évacuer ; appeler les secours sans amélioration.',
      ],
      es: [
        'Reconocer: escalofríos, habla trabada, movimientos torpes, confusión. Sacar a la persona del viento y quitar la ropa mojada de inmediato.',
        'Calentar el núcleo: capas aislantes, gorro, base seca, bebidas dulces calientes si está totalmente consciente. Compartir calor corporal en un saco si es posible.',
        'Nunca frote las extremidades ni dé alcohol. Mánipule con suavidad — incluso caminar puede provocar paro cardíaco. Evacúe; llame a rescate si no mejora.',
      ],
    },
  },
  {
    id: 'sprain',
    titleKey: 'sprain',
    steps: {
      en: [
        'Stop hiking. Rest the ankle immediately — pushing on worsens tears and turns a sprain into a rescue.',
        'Apply RICE: Rest, Ice (cold pack or snow in cloth, 15 min), Compression (elastic wrap, not too tight), Elevation above heart level.',
        'Test standing carefully. If weight-bearing is impossible or pain is severe, splint with a folded mat and trekking poles, and descend with help.',
      ],
      bs: [
        'Prestanite s hodanjem. Odmah odmorite gležanj — nastavak pogoršava ozljedu i pretvara istegnuće u spašavanje.',
        'Primijenite RICE: Odmor, Led (hladni paket ili snijeg u krpom, 15 min), Kompresija (elastični zavoj, ne prečvrsto), Elevacija iznad srca.',
        'Pažljivo testirajte stajanje. Ako stajanje nije moguće ili je bol jaka, imobilizirajte savijenom prostirkom i štapovima te silazite s pomoću.',
      ],
      de: [
        'Wandern beenden. Knöchel sofort schonen — Belastung verschlimmert die Verletzung.',
        'PECH anwenden: Pause, Eis (Kühlpack oder Schnee im Tuch, 15 Min.), Compression (elastische Binde, nicht zu fest), Höhenlager über Herzniveau.',
        'Stehen vorsichtig testen. Bei Belastungsunfähigkeit oder starken Schienen: mit gefalteter Matte und Stöcken schienen und mit Hilfe absteigen.',
      ],
      fr: [
        'Arrêtez la marche. Reposez la cheville immédiatement — forcer aggrave la blessure.',
        'Appliquez la méthode RGCE : Repos, Glace (poche froide ou neige dans un tissu, 15 min), Compression (bande élastique, sans serrer trop), Élévation au-dessus du cœur.',
        'Testez la station debout prudemment. Si l’appui est impossible ou la douleur forte, immobilisez avec un tapis plié et des bâtons, et descendez avec de l’aide.',
      ],
      es: [
        'Deja de caminar. Reposar el tobillo de inmediato — forzarlo empeora la lesión.',
        'Aplica el método RICE: Reposo, Hielo (bolsa fría o nieve en un paño, 15 min), Compresión (vendaje elástico, sin apretar demasiado), Elevación por encima del corazón.',
        'Prueba a ponerte de pie con cuidado. Si no puedes apoyarte o el dolor es fuerte, inmoviliza con una esterilla plegada y bastones, y baja con ayuda.',
      ],
    },
  },
  {
    id: 'heatstroke',
    titleKey: 'heatstroke',
    steps: {
      en: [
        'Recognize: hot dry skin (or stopped sweating), rapid pulse, confusion, nausea, headache. This is a medical emergency.',
        'Cool aggressively: shade, soak clothing with water, fan continuously, apply cold packs to neck, armpits and groin.',
        'Sip cool water only if fully conscious. Descend immediately; call rescue — untreated heatstroke damages organs within minutes.',
      ],
      bs: [
        'Prepoznajte: vruća suha koža (ili prestanak znojenja), ubrzan puls, konfuzija, mučnina, glavobolja. Ovo je medicinski hitan slučaj.',
        'Hladite agresivno: hladovina, natopite odjeću vodom, stalno ventilirajte, stavite hladne obloge na vrat, pazuhe i prepone.',
        'Pijte hladnu vodu samo ako je osoba potpuno svjesna. Odmah siđite; pozovite spašavanje — neliječeni toplotni udar oštećuje organe za nekoliko minuta.',
      ],
      de: [
        'Erkennen: heiße trockene Haut (oder aufgehörtes Schwitzen), rascher Puls, Verwirrtheit, Übelkeit, Kopfschmerzen. Notfall!',
        'Aggressiv kühlen: Schatten, Kleidung mit Wasser durchnässen, ständig fächeln, Kühlpacks an Nacken, Achseln und Leisten.',
        'Nur bei vollem Bewusstsein kühles Wasser in kleinen Schlucken. Sofort absteigen; Rettung rufen — unbehandelter Hitzschlag schädigt Organe in Minuten.',
      ],
      fr: [
        'Reconnaître : peau chaude et sèche (ou arrêt de la transpiration), pouls rapide, confusion, nausée, mal de tête. Urgence médicale.',
        'Refroidir agressivement : ombre, tremper les vêtements d’eau, éventer en continu, poches froides sur le cou, les aisselles et l’aine.',
        'Boire de l’eau fraîche uniquement si pleinement conscient(e). Descendez immédiatement ; appelez les secours — un coup de chaleur non traité endommage les organes en quelques minutes.',
      ],
      es: [
        'Reconocer: piel caliente y seca (o sudor detenido), pulso rápido, confusión, náuseas, dolor de cabeza. Es una emergencia médica.',
        'Enfriar de forma agresiva: sombra, empapar la ropa con agua, dar aire constantemente, compresas frías en cuello, axilas e ingles.',
        'Beber agua fresca solo si está totalmente consciente. Descienda de inmediato; llame a rescate — el golpe de calor sin tratar daña los órganos en minutos.',
      ],
    },
  },
  {
    id: 'snakebite',
    titleKey: 'snakebite',
    steps: {
      en: [
        'Keep the victim calm and still, seated. Panic spreads venom faster. Remove rings and tight gear before swelling starts.',
        'Immobilize the bitten limb at heart level with a splint. Do NOT cut, suck, apply a tourniquet, or apply ice.',
        'Note the snake’s color/shape if safe to observe. Call rescue immediately — if far away, walk slowly with rest stops rather than run.',
      ],
      bs: [
        'Držite žrtvu mirnom i sjedećom. Panika širi otrov brže. Uklonite prstenje i usku opremu prije otoka.',
        'Imobilizirajte ugrizeni ud na razini srca udlagom. NE režite, NE sisajte, NE stavljajte kvačilo za krv niti led.',
        'Zabilježite boju/oblik zmije ako je sigurno. Odmah pozovite spašavanje — ako je daleko, hodajte polako s pauzama umjesto trčanja.',
      ],
      de: [
        'Opfer ruhig und sitzend halten. Panik verbreitet das Gift schneller. Ringe und enge Ausrüstung vor Schwellung entfernen.',
        'Bissene Extremität in Herzhöhe mit Schiene ruhigstellen. NICHT schneiden, aussaugen, Abbindeband oder Eis verwenden.',
        'Farbe/Form der Schlange notieren, wenn sicher beobachtbar. Sofort Rettung rufen — bei Entfernung langsam mit Pausen gehen statt laufen.',
      ],
      fr: [
        'Gardez la victime calme et assise. La panique propage le venin plus vite. Retirez bagues et matériel serré avant le gonflement.',
        'Immobilisez le membre mordu au niveau du cœur avec une attelle. NE PAS inciser, aspirer, poser un garrot ni appliquer de glace.',
        'Notez la couleur/forme du serpent si vous pouvez l’observer sans risque. Appelez les secours immédiatement — si loin, marchez lentement avec des pauses plutôt que courir.',
      ],
      es: [
        'Mantén a la víctima calmada y sentada. El pánico difunde el veneno más rápido. Quita anillos y equipo ajustado antes de que aparezca la hinchazón.',
        'Inmoviliza el miembro mordido a la altura del corazón con una férula. NO cortes, NO succiones, NO uses torniquete ni hielo.',
        'Anota el color/forma de la serpiente si es seguro observarlo. Llama a rescate de inmediato — si está lejos, camina despacio con paradas en lugar de correr.',
      ],
    },
  },
  {
    id: 'blisters',
    titleKey: 'blisters',
    steps: {
      en: [
        'Stop at the first hot spot — do not wait for a full blister. Tape the area (sports tape or blister plaster) over dry skin.',
        'If a blister has formed, drain small ones with a sterilized needle at the edge; leave the skin on as a natural patch.',
        'Dress with a blister pad, apply extra socks or insole adjustments to remove friction, and keep the wound clean and dry overnight.',
      ],
      bs: [
        'Prestanite na prvom osjetu vrućine — ne čekajte potpuni mjehur. Zalijepite područje (sportska traka ili flaster) preko suhe kože.',
        'Ako se formirao mjehur, ispraznite manje sterilnom iglom na rubu; ostavite kožu kao prirodni flaster.',
        'Prekrijte flasterom, dodajte extra čarape ili uloške da uklonite trenje, i održavajte ranu čistom i suhom preko noći.',
      ],
      de: [
        'Bei der ersten heißen Stelle anhalten — nicht auf eine volle Blase warten. Stelle (Sporttape oder Blasenpflaster) auf trockene Haut kleben.',
        'Bei geblähter Blase: kleine mit sterilisierter Nadel am Rand entleeren; Haut als natürliches Pflaster belassen.',
        'Mit Blasenpflaster abdecken, zusätzliche Socken oder Einlagen gegen Reibung, und die Wunde über Nacht sauber und trocken halten.',
      ],
      fr: [
        'Arrêtez-vous au premier point chaud — n’attendez pas une ampoule pleine. Empaumez la zone (adhésif sportif ou pansement) sur peau sèche.',
        'Si une ampoule s’est formée, percez les petites avec une aiguille stérilisée au bord ; gardez la peau comme pansement naturel.',
        'Couvrez d’un pansement spécial, ajoutez des chaussettes ou ajustez la semelle pour éliminer le frottement, et gardez la plaie propre et sèche la nuit.',
      ],
      es: [
        'Detente en el primer punto caliente — no esperes a que salga una ampolla. Aplica cinta (adhesivo deportivo o esparadrapo) sobre piel seca.',
        'Si ya se formó una ampolla, drena las pequeñas con una aguja esterilizada por el borde; deja la piel como parche natural.',
        'Cubre con un apósito especial, añade calcetines extra o ajusta la plantilla para eliminar la fricción, y mantén la herida limpia y seca durante la noche.',
      ],
    },
  },
  {
    id: 'dehydration',
    titleKey: 'dehydration',
    steps: {
      en: [
        'Recognize: dark urine, headache, dizziness, fatigue, extreme thirst. dehydration worsens altitude sickness and frostbite risk.',
        'Rest in shade and drink steadily: 300–500 ml every 20–30 min, adding electrolyte tablets or a pinch of salt + sugar to a bottle.',
        'Avoid sodas and alcohol — they worsen dehydration. Resume hiking only after urine lightens and dizziness clears.',
      ],
      bs: [
        'Prepoznajte: tamna mokraća, glavobolja, vrtoglavica, umor, ekstremna žeđ. Dehidracija pogoršava visinsku bolest i rizik od smrzavanja.',
        'Odmorite se u sjeni i pijte redovno: 300–500 ml svakih 20–30 min, dodajući elektrolit tablete ili prstohvat soli + šećera u bocu.',
        'Izbjegavajte gazirana pića i alkohol — pogoršavaju dehidraciju. Nastavite tek nakon što se mokraća posvijetli i vrtoglavica prođe.',
      ],
      de: [
        'Erkennen: dunkler Urin, Kopfschmerzen, Schwindel, Müdigkeit, starker Durst. Dehydration verschlimmert Höhenkrankheit und Erfrierungsrisiko.',
        'Im Schatten pausieren und gleichmäßig trinken: 300–500 ml alle 20–30 Min., mit Elektrolyttabletten oder einer Prise Salz + Zucker in der Flasche.',
        'Süßgetränke und Alkohol meiden — sie verschlimmern Dehydration. Erst weitergehen, wenn der Urin heller wird und der Schwindel verschwindet.',
      ],
      fr: [
        'Reconnaître : urine foncée, mal de tête, vertiges, fatigue, soif extrême. La déshydratation aggrave le mal d’altitude et le risque d’engelures.',
        'Reposez-vous à l’ombre et buvez régulièrement : 300–500 ml toutes les 20–30 min, avec des comprimés d’électrolytes ou une pincée de sel + sucre dans la gourde.',
        'Évitez les sodas et l’alcool — ils aggravent la déshydratation. Reprenez la marche seulement quand l’urine s’éclaircit et que les vertiges disparaissent.',
      ],
      es: [
        'Reconocer: orina oscura, dolor de cabeza, mareo, fatiga, sed extrema. La deshidratación empeora el mal de altura y el riesgo de congelación.',
        'Descansa en la sombra y bebe de forma constante: 300–500 ml cada 20–30 min, con tabletas de electrolitos o una pizca de sal + azúcar en la botella.',
        'Evita refrescos y alcohol — empeoran la deshidratación. Reanuda la marcha solo cuando la orina aclare y pase el mareo.',
      ],
    },
  },
];
