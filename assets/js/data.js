/**
 * Dados da loja e da vitrine.
 * ------------------------------------------------------------------
 * Para trocar telefone, Instagram, endereço ou horário, edite STORE.
 * Para adicionar uma peça na vitrine, copie um item de PRODUCTS,
 * troque os textos e coloque as fotos em assets/img/ (.webp + .jpg).
 * Nada aqui é enviado para servidor nenhum: só monta a página e as
 * mensagens que abrem no WhatsApp.
 */

export const STORE = Object.freeze({
  name: 'Andréa Lopes',
  tagline: 'Moda Feminina',
  // Somente números, com DDI 55 + DDD 34.
  whatsapp: '5534988572521',
  whatsappLabel: '(34) 98857-2521',
  instagram: 'andrealopesstore',
  city: 'Uberlândia – MG',
  // Preencha quando a loja confirmar. Enquanto estiver vazio, o site
  // oferece "pedir localização/horário pelo WhatsApp".
  address: '',
  hours: '',
});

export const SIZES = Object.freeze(['PP', 'P', 'M', 'G', 'GG', 'Não sei']);

export const CATEGORIES = Object.freeze([
  'Calças',
  'Shorts',
  'Blusas',
  'Tops',
  'Vestidos',
  'Saias',
]);

export const PRODUCTS = Object.freeze([
  {
    id: 'blusa-assimetrica',
    name: 'Blusa assimétrica',
    subtitle: 'com detalhe de renda no cetim',
    category: 'Blusas',
    image: 'blusa-assimetrica-preta',
    width: 405,
    height: 770,
    alt: 'Blusa assimétrica preta de cetim com barra de renda, pendurada em um cabide',
    note: 'Renda delicada que valoriza a peça',
    features: ['Tecido acetinado', 'Modelagem assimétrica', 'Leve e confortável'],
    colors: [
      { name: 'Preto', hex: '#151413', thumb: 'blusa-assimetrica-preta' },
      { name: 'Dourado', hex: '#c9a43a', thumb: 'blusa-assimetrica-dourada' },
      { name: 'Branco', hex: '#f3f1ec', thumb: 'blusa-assimetrica-branca' },
      { name: 'Azul', hex: '#7f9fbd', thumb: 'blusa-assimetrica-azul' },
    ],
  },
  {
    id: 'saia-midi-plissada',
    name: 'Saia midi plissada',
    subtitle: 'metalizada, com cós de elástico',
    category: 'Saias',
    image: 'look-saia-plissada-dourada',
    imageSmall: 'look-saia-plissada-dourada-480',
    width: 828,
    height: 1033,
    alt: 'Modelo usando saia midi plissada dourada metalizada com blusa preta ombro a ombro',
    note: 'Na foto: com blusa preta ombro a ombro',
    features: ['Brilho metalizado', 'Plissado fluido', 'Cós com elástico'],
    colors: [{ name: 'Dourado', hex: '#b39257' }],
  },
]);
