// 预设分类与情侣出行场景模板库
window.PACKING_CATEGORIES = [
  { id: 'docs', name: '证件钱财', icon: '🪪' },
  { id: 'tech', name: '电子数码', icon: '🔌' },
  { id: 'clothes', name: '衣物鞋帽', icon: '👕' },
  { id: 'care', name: '洗护美妆', icon: '🧴' },
  { id: 'health', name: '药品防护', icon: '🩹' },
  { id: 'misc', name: '日用杂物', icon: '🎒' }
];

// assignee 取值：'me' (我带) | 'her' (她带) | 'both' (各自都带) | 'unassigned' (待认领)
window.DEFAULT_TEMPLATES = [
  {
    id: 'tpl-weekend',
    name: '周末短途游',
    emoji: '🚄',
    desc: '2~3天周边放松，轻装简行不漏必需品',
    builtin: true,
    items: [
      { name: '身份证', category: 'docs', assignee: 'both', qty: 1, note: '出门前再摸一下口袋' },
      { name: '驾驶证', category: 'docs', assignee: 'me', qty: 1, note: '租车/自驾用' },
      { name: '手机充电线 & 快充头', category: 'tech', assignee: 'both', qty: 1, note: '' },
      { name: '大容量充电宝', category: 'tech', assignee: 'me', qty: 1, note: '记得提前充满电' },
      { name: '蓝牙耳机', category: 'tech', assignee: 'both', qty: 1, note: '高铁上用' },
      { name: '换洗衣物', category: 'clothes', assignee: 'both', qty: 2, note: '按天数带，看天气加外套' },
      { name: '内衣 & 袜子', category: 'clothes', assignee: 'both', qty: 3, note: '多备一套' },
      { name: '睡衣', category: 'clothes', assignee: 'both', qty: 1, note: '' },
      { name: '护肤品小样 / 化妆品', category: 'care', assignee: 'her', qty: 1, note: '' },
      { name: '洗面奶 & 牙刷', category: 'care', assignee: 'both', qty: 1, note: '' },
      { name: '一次性浴巾 / 压缩毛巾', category: 'care', assignee: 'her', qty: 2, note: '酒店卫生必备' },
      { name: '防晒霜', category: 'care', assignee: 'her', qty: 1, note: '两人共用' },
      { name: '肠胃药 & 创可贴', category: 'health', assignee: 'me', qty: 1, note: '' },
      { name: '晴雨伞', category: 'misc', assignee: 'me', qty: 1, note: '带一把轻便的' },
      { name: '纸巾 & 湿巾', category: 'misc', assignee: 'her', qty: 2, note: '' }
    ]
  },
  {
    id: 'tpl-long',
    name: '长途旅行',
    emoji: '✈️',
    desc: '4~7天跨省/长假出游，涵盖托运与常用装备',
    builtin: true,
    items: [
      { name: '身份证 / 护照', category: 'docs', assignee: 'both', qty: 1, note: '检查有效期' },
      { name: '学生证 / 优惠证件', category: 'docs', assignee: 'both', qty: 1, note: '景区门票打折' },
      { name: '插线板 / 多口充电器', category: 'tech', assignee: 'me', qty: 1, note: '解决酒店插座少的问题' },
      { name: '充电宝', category: 'tech', assignee: 'me', qty: 1, note: '≤20000mAh 且有 3C 标识，需随身登机' },
      { name: '相机 & 备用电池/存储卡', category: 'tech', assignee: 'me', qty: 1, note: '清空内存卡、充满电' },
      { name: '自拍杆 / 三脚架', category: 'tech', assignee: 'her', qty: 1, note: '合照神器' },
      { name: '换洗上衣 & 裤子/裙子', category: 'clothes', assignee: 'both', qty: 5, note: '提前配好每天穿搭' },
      { name: '内衣 & 袜子', category: 'clothes', assignee: 'both', qty: 6, note: '' },
      { name: '舒适运动鞋 / 备用鞋', category: 'clothes', assignee: 'both', qty: 1, note: '' },
      { name: '薄外套 / 冲锋衣', category: 'clothes', assignee: 'both', qty: 1, note: '飞机空调冷或早晚温差' },
      { name: '护肤品 & 彩妆全套', category: 'care', assignee: 'her', qty: 1, note: '液体超 100ml 记得托运' },
      { name: '洗发水 & 沐浴露分装', category: 'care', assignee: 'her', qty: 1, note: '' },
      { name: '隐形眼镜 & 护理液', category: 'care', assignee: 'her', qty: 1, note: '按天数多带两副日抛' },
      { name: '常备药包（感冒/布洛芬/晕车）', category: 'health', assignee: 'me', qty: 1, note: '' },
      { name: '一次性马桶垫 & 四件套', category: 'misc', assignee: 'her', qty: 1, note: '' },
      { name: '脏衣收纳袋', category: 'misc', assignee: 'me', qty: 2, note: '区分干净和换下来的衣服' },
      { name: 'U型枕 & 眼罩耳塞', category: 'misc', assignee: 'both', qty: 1, note: '长途交通必备' }
    ]
  },
  {
    id: 'tpl-beach',
    name: '海边度假',
    emoji: '🏖️',
    desc: '玩水拍照防晒全套，轻松享受海岛假期',
    builtin: true,
    items: [
      { name: '身份证', category: 'docs', assignee: 'both', qty: 1, note: '' },
      { name: '手机防水袋', category: 'tech', assignee: 'me', qty: 2, note: '提前塞纸巾试漏' },
      { name: '充电宝 & 数据线', category: 'tech', assignee: 'me', qty: 1, note: '' },
      { name: '泳衣 / 泳裤', category: 'clothes', assignee: 'both', qty: 2, note: '带两套方便换洗晾干' },
      { name: '沙滩拖鞋 / 洞洞鞋', category: 'clothes', assignee: 'both', qty: 1, note: '' },
      { name: '墨镜 & 防晒帽', category: 'clothes', assignee: 'both', qty: 1, note: '拍照又防晒' },
      { name: '防晒衣 / 度假长裙', category: 'clothes', assignee: 'both', qty: 2, note: '' },
      { name: '高倍防水防晒霜 & 喷雾', category: 'care', assignee: 'her', qty: 2, note: '海边紫外线强，多带一瓶' },
      { name: '晒后修复芦荟胶', category: 'care', assignee: 'her', qty: 1, note: '晚上厚敷' },
      { name: '驱蚊液 / 止痒膏', category: 'health', assignee: 'me', qty: 1, note: '' },
      { name: '速干大浴巾', category: 'misc', assignee: 'me', qty: 2, note: '上岸擦干保暖' },
      { name: '密封防水袋（装湿泳衣）', category: 'misc', assignee: 'her', qty: 2, note: '' }
    ]
  },
  {
    id: 'tpl-stayover',
    name: '同城过夜 / 回老家',
    emoji: '🏡',
    desc: '周末住一两晚或回家探亲，极简刚需清单',
    builtin: true,
    items: [
      { name: '身份证', category: 'docs', assignee: 'both', qty: 1, note: '' },
      { name: '家门钥匙 / 门禁卡', category: 'docs', assignee: 'both', qty: 1, note: '' },
      { name: '手机充电器', category: 'tech', assignee: 'both', qty: 1, note: '' },
      { name: '第二天换洗衣物', category: 'clothes', assignee: 'both', qty: 1, note: '' },
      { name: '贴身衣物 & 袜子', category: 'clothes', assignee: 'both', qty: 2, note: '' },
      { name: '基础护肤 & 卸妆', category: 'care', assignee: 'her', qty: 1, note: '' },
      { name: '眼镜盒 / 隐形眼镜', category: 'care', assignee: 'both', qty: 1, note: '' },
      { name: '伴手礼 / 带回家的特产', category: 'misc', assignee: 'unassigned', qty: 1, note: '提前商量谁提' }
    ]
  }
];
