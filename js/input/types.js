export const qrTypeConfig = {
    url: { fields: [{ id: 'urlInput', label: '网址', type: 'text', placeholder: 'https://example.com', value: 'https://example.com' }], encode: (values) => values.urlInput || 'https://example.com' },
    text: { fields: [{ id: 'textInput', label: '文本内容', type: 'text', placeholder: '请输入文本内容', value: '和面包狗一起，定制你的二维码' }], encode: (values) => values.textInput || '和面包狗一起，定制你的二维码' },
    email: { fields: [{ id: 'emailInput', label: '电子邮箱', type: 'email', placeholder: 'example@domain.com', value: 'hello@example.com' }, { id: 'subjectInput', label: '邮件主题（选填）', type: 'text', placeholder: '请输入邮件主题' }], encode: (values) => `mailto:${values.emailInput || 'hello@example.com'}${values.subjectInput ? '?subject=' + encodeURIComponent(values.subjectInput) : ''}` },
    phone: { fields: [{ id: 'phoneInput', label: '电话号码', type: 'tel', placeholder: '+86 138 0000 0000', value: '+86 138 0000 0000' }], encode: (values) => `tel:${values.phoneInput || '+86 138 0000 0000'}` },
    wifi: { fields: [{ id: 'wifiSsid', label: '网络名称 (SSID)', type: 'text', placeholder: '例如：面包狗站 Wi-Fi', value: '面包狗站 Wi-Fi', help: '手机搜索 Wi-Fi 时显示的名称' }, { id: 'wifiPassword', label: '密码', type: 'password', placeholder: '请输入 Wi-Fi 密码', value: '12345678', help: '无密码的开放网络请留空' }, { id: 'wifiSecurity', label: '加密方式', type: 'select', options: [{ value: 'WPA', label: 'WPA / WPA2（最常用）' }, { value: 'WEP', label: 'WEP' }, { value: 'nopass', label: '无加密（开放）' }], value: 'WPA', help: '家庭和办公室一般选择 WPA/WPA2' }], encode: (values) => `WIFI:S:${values.wifiSsid || '面包狗站 Wi-Fi'};T:${values.wifiSecurity || 'WPA'};P:${values.wifiPassword || ''};;` },
    vcard: { fields: [
        { id: 'vcardName', label: '姓名', type: 'text', placeholder: '面包狗站', value: '面包狗站', help: '个人姓名或企业名称' },
        { id: 'vcardOrg', label: '公司 / 组织', type: 'text', placeholder: '面包狗站', value: '面包狗站', help: '所属公司或机构名称' },
        { id: 'vcardTitle', label: '职位', type: 'text', placeholder: '产品设计师', value: '', help: '职务或头衔' },
        { id: 'vcardEmail', label: '电子邮箱', type: 'email', placeholder: 'zhangsan@example.com', value: 'zhangsan@example.com', help: '联系邮箱地址' },
        { id: 'vcardPhone', label: '联系电话', type: 'tel', placeholder: '+86 138 0000 0000', value: '+86 138 0000 0000', help: '建议包含国际区号' },
        { id: 'vcardUrl', label: '个人 / 公司网站', type: 'url', placeholder: 'https://example.com', value: 'https://example.com', help: '个人主页或公司官网' },
        { id: 'vcardAddress', label: '地址', type: 'text', placeholder: '北京市朝阳区示例路 123 号', value: '', help: '详细联系地址' },
        { id: 'vcardNote', label: '备注', type: 'text', placeholder: '补充说明', value: '', help: '附加信息（建议简短以保证扫码顺畅）' }
    ], encode: (values) => {
        const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
        lines.push(`FN:${values.vcardName || '面包狗站'}`);
        if (values.vcardOrg) lines.push(`ORG:${values.vcardOrg}`);
        if (values.vcardTitle) lines.push(`TITLE:${values.vcardTitle}`);
        lines.push(`EMAIL:${values.vcardEmail || 'zhangsan@example.com'}`);
        lines.push(`TEL:${values.vcardPhone || '+86 138 0000 0000'}`);
        if (values.vcardUrl) lines.push(`URL:${values.vcardUrl}`);
        if (values.vcardAddress) lines.push(`ADR:;;${values.vcardAddress};;;;`);
        if (values.vcardNote) lines.push(`NOTE:${values.vcardNote}`);
        lines.push('END:VCARD');
        return lines.join('\n');
    } },
    maps: {
        fields: [
            { id: 'mapsAddress', label: '地址或地点名称', type: 'text', placeholder: '输入地址或粘贴地图链接', value: '北京天安门', help: '支持直接输入地点名称/地址，或粘贴地图分享链接' }
        ],
        encode: (values) => {
            const addr = values.mapsAddress || '北京天安门';
            if (addr.startsWith('http')) return addr;
            return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
        }
    },
    calendar: {
        fields: [
            { id: 'calTitle', label: '日程标题', type: 'text', placeholder: '团队例会', value: '会议日程', help: '必填' },
            { id: 'calLocation', label: '地点', type: 'text', placeholder: 'A 会议室', value: '' },
            { id: 'calStart', label: '开始时间', type: 'datetime-local', value: '' },
            { id: 'calEnd', label: '结束时间', type: 'datetime-local', value: '' },
            { id: 'calDescription', label: '日程说明', type: 'text', placeholder: '会议议程或备注', value: '' },
            { id: 'calUrl', label: '详情链接', type: 'text', placeholder: 'https://example.com', value: '' }
        ],
        encode: (values) => {
            const fmt = (dt) => {
                if (!dt) return '';
                return dt.replace(/[-:]/g, '').replace('T', 'T') + '00Z';
            };
            const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Breadog//面包狗站//ZH', 'BEGIN:VEVENT'];
            lines.push(`SUMMARY:${values.calTitle || '会议日程'}`);
            if (values.calStart) lines.push(`DTSTART:${fmt(values.calStart)}`);
            if (values.calEnd) lines.push(`DTEND:${fmt(values.calEnd)}`);
            if (values.calLocation) lines.push(`LOCATION:${values.calLocation}`);
            if (values.calDescription) lines.push(`DESCRIPTION:${values.calDescription}`);
            if (values.calUrl) lines.push(`URL:${values.calUrl}`);
            lines.push('END:VEVENT', 'END:VCALENDAR');
            return lines.join('\r\n');
        }
    },
    sms: {
        fields: [
            { id: 'smsNumber', label: '接收手机号', type: 'tel', placeholder: '+86 138 0000 0000', value: '+86 138 0000 0000' },
            { id: 'smsBody', label: '短信内容（选填）', type: 'text', placeholder: '你好！', value: '' }
        ],
        encode: (values) => {
            const num = values.smsNumber || '+86 138 0000 0000';
            const body = values.smsBody;
            return body ? `smsto:${num}?body=${encodeURIComponent(body)}` : `smsto:${num}`;
        }
    },
    crypto: {
        fields: [
            { id: 'cryptoCoin', label: '币种', type: 'select', options: [{ value: 'bitcoin', label: '比特币 (BTC)' }, { value: 'ethereum', label: '以太坊 (ETH)' }], value: 'bitcoin' },
            { id: 'cryptoAddress', label: '钱包地址', type: 'text', placeholder: '请输入收款钱包地址', value: '', help: '你的数字货币收款地址' },
            { id: 'cryptoAmount', label: '金额（选填）', type: 'text', placeholder: '0.001', value: '', help: '以 BTC 或 ETH 为单位' }
        ],
        encode: (values) => {
            const coin = values.cryptoCoin || 'bitcoin';
            const addr = values.cryptoAddress;
            const amt = values.cryptoAmount;
            if (!addr) return '';
            if (!amt) return addr;
            if (coin === 'bitcoin') return `bitcoin:${addr}?amount=${amt}`;
            if (coin === 'ethereum') return `ethereum:${addr}?value=${amt}`;
            return addr;
        }
    },
    social: {
        fields: [
            { id: 'socialPlatform', label: '社交平台', type: 'select', options: [
                { value: 'instagram', label: 'Instagram' },
                { value: 'twitter', label: 'X / Twitter' },
                { value: 'tiktok', label: 'TikTok' },
                { value: 'linkedin', label: 'LinkedIn' },
                { value: 'youtube', label: 'YouTube' },
                { value: 'github', label: 'GitHub' }
            ], value: 'instagram' },
            { id: 'socialUsername', label: '用户名', type: 'text', placeholder: '请输入用户名', value: '', help: '无需包含 @ 符号' }
        ],
        encode: (values) => {
            const platform = values.socialPlatform || 'instagram';
            const username = values.socialUsername;
            if (!username) return '';
            const urls = {
                instagram: `https://instagram.com/${encodeURIComponent(username)}`,
                twitter: `https://x.com/${encodeURIComponent(username)}`,
                tiktok: `https://tiktok.com/@${encodeURIComponent(username)}`,
                linkedin: `https://linkedin.com/in/${encodeURIComponent(username)}`,
                youtube: `https://youtube.com/@${encodeURIComponent(username)}`,
                github: `https://github.com/${encodeURIComponent(username)}`
            };
            return urls[platform] || `https://${platform}.com/${username}`;
        }
    }
};
