const TrackingParams = [
    'utm(?:_[a-z_]*)?',
    'mtm(?:_[a-z_]*)?',
    'ga_[a-z_]+',
    'yclid',
    '_openstat',
    'fb_action_(?:types|ids)',
    'fb_(?:source|ref)',
    'fbclid',
    'action_(?:object|type|ref)_map',
    'gs_l',
    'mkt_tok',
    'hmb_(?:campaign|medium|source)',
    'gclid',
    'srsltid',
    'otm_[a-z_]*',
    'cmpid',
    'os_ehash',
    '_ga',
    '_gl',
    '__twitter_impression',
    'wt_?z?mc',
    'wtrid',
    '[a-z]?mc',
    'dclid',
    'Echobox',
    'spm',
    'vn(?:_[a-z]*)+',
    'tracking_source',
    'ceneo_spo',
    'itm_(?:campaign|medium|source)',
    '__hsfp',
    '__hssc',
    '__hstc',
    '_hsenc',
    '__s',
    'hsCtaTracking',
    'mc_(?:eid|cid|tc)',
    'ml_subscriber',
    'ml_subscriber_hash',
    'msclkid',
    'oly_anon_id',
    'oly_enc_id',
    'rb_clickid',
    's_cid',
    'vero_conv',
    'vero_id',
    'wickedid',
    'twclid',
    'ref_?',
    'referrer',
]

const Tracking = new RegExp(`^(?:${TrackingParams.join('|')})=`, 'i')
const Url = /https?:\/\/[^\s<>]+/gi
const Ending = /[)\]}.,!;:'"*|~`]+$/
const Query = /\?([^#]*)/

const cleanUrl = (match: string) => {
    const ending = Ending.exec(match)?.[0] ?? ''
    const url = match.slice(0, match.length - ending.length)
    const clean = url.replace(Query, (query, params: string) => {
        const all = params.split('&')
        const kept = all.filter(param => !Tracking.test(param))
        if (kept.length === all.length) return query
        return kept.length ? `?${kept.join('&')}` : ''
    })
    return clean + ending
}

export const cleanText = (text: string) => text.replace(Url, cleanUrl)
