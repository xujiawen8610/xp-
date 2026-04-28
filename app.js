const characters = [
    "深夜独处的安静时光",
    "朋友小聚的热闹氛围",
    "下雨天宅家刷剧",
    "阳光下散步或慢跑",
    "独自去咖啡馆",
    "周末早起安排满满",
    "临时起意的短途旅行",
    "精致整理房间",
    "做饭/下厨",
    "逛展览/博物馆",
    "去 Livehouse/音乐节",
    "逛街/商场",
    "早睡早起",
    "夜里精神最好",
    "需要明确计划再行动",
    "先行动再随机应变",
    "喜欢长时间专注工作",
    "喜欢分段/碎片化处理",
    "朋友圈分享日常",
    "把情绪写进文字/日记",
    "宅家玩游戏或看视频",
    "养宠物或和动物互动",
    "在自然环境里放空",
    "喜欢有仪式感的生活细节"
];

const ratings = [
    { value: "非常讨厌", label: "非常讨厌" },
    { value: "比较讨厌", label: "比较讨厌" },
    { value: "无感", label: "无感" },
    { value: "比较喜欢", label: "比较喜欢" },
    { value: "非常喜欢", label: "非常喜欢" },
    { value: "没体验", label: "没体验" }
];

const listEl = document.getElementById("character-list");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");
const remainCountEl = document.getElementById("remain-count");
const resultEl = document.getElementById("result");

const state = {};
const storageKey = "vibe-persona-selections-v1";
const ratingValues = new Set(ratings.map((item) => item.value));

function loadState() {
    try {
        const raw = localStorage.getItem(storageKey);
        if (!raw) return;

        const saved = JSON.parse(raw);
        if (!saved || typeof saved !== "object") return;

        Object.keys(saved).forEach((key) => {
            const index = Number(key);
            const value = saved[key];
            if (!Number.isInteger(index)) return;
            if (index < 0 || index >= characters.length) return;
            if (!ratingValues.has(value)) return;
            state[index] = value;
        });
    } catch (error) {
        // 忽略损坏或不可用的本地缓存
    }
}

function persistState() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
        // 忽略隐私模式或存储配额异常
    }
}

function renderList() {
    listEl.innerHTML = "";

    characters.forEach((name, index) => {
        const row = document.createElement("div");
        row.className = "row";
        row.style.animationDelay = `${index * 0.02}s`;

        const title = document.createElement("div");
        title.className = "name";
        title.textContent = name;

        row.appendChild(title);

        ratings.forEach((rating) => {
            const label = document.createElement("label");
            label.className = "choice";

            const input = document.createElement("input");
            input.type = "radio";
            input.name = `char-${index}`;
            input.value = rating.value;
            input.dataset.charIndex = index;
            input.addEventListener("change", handleChange);
            if (state[index] === rating.value) {
                input.checked = true;
            }

            const text = document.createElement("span");
            text.textContent = rating.label;

            label.appendChild(input);
            label.appendChild(text);
            row.appendChild(label);
        });

        listEl.appendChild(row);
    });
}

function handleChange(event) {
    const index = Number(event.target.dataset.charIndex);
    state[index] = event.target.value;
    persistState();
    updateStatus();
}

function updateStatus() {
    const remain = characters.length - Object.keys(state).length;
    remainCountEl.textContent = remain;
    submitBtn.disabled = remain !== 0;
    statusEl.textContent = remain === 0 ? "可以提交了" : `还差 ${remain} 个条目未选择`;
}

function buildPrompt() {
    const validSelections = characters
        .map((name, index) => ({ name, rating: state[index] }))
        .filter(item => item.rating !== "没体验" && item.rating !== "无感");

    if (validSelections.length === 0) {
        return "用户对所有场景都没体验或无感。请用纯文本给出中性、简短但有判断的氛围画像，不要使用任何Markdown符号。";
    }

    const lines = validSelections.map(item => `${item.name}: ${item.rating}`);

    return `以下是该用户的日常偏好评分（已过滤无感数据）：
${lines.join("\n")}

请根据以上偏好，生成一份氛围感人格画像。

输出规范：
1. 必须使用纯文本输出，绝对不要出现任何 Markdown 语法（不要出现 #、*、-、>、\` 等符号）。
2. 第 1 行以“关键词：”开头，给出 4-6 个关键词，用“、”分隔。
3. 第 2 行以“分析：”开头，字数 220-320 字，描述节奏、社交能量、空间感、仪式感、情绪稳定性、对变化的态度。
4. 第 3 行以“判断：”开头，给出 3-5 条简短判断，用分号隔开，允许出现相反倾向的“可能性”。
5. 第 4 行以“建议：”开头，给出 3-4 条生活方式或场景建议，用分号隔开。
6. 语言风格保持中性平等，表达直接但不过度刻薄，允许加入少量随机化措辞以提升差异性。
`;
}

async function handleSubmit() {
    if (submitBtn.disabled) return;

    resultEl.classList.add("loading");
    resultEl.textContent = "分析中，请稍等...";

    const systemPrompt = `你是一位善于观察生活细节的氛围感分析师。
你的任务是根据用户对日常场景的喜恶，给出中性、直接且有判断力的性格画像。
请避免心理诊断式结论，不要涉及现实群体标签，语气平等、不刻薄但有洞察。`;
    const payload = {
        model: "deepseek-v4-flash",
        messages: [
            {
                role: "system",
                content: systemPrompt
            },
            {
                role: "user",
                content: buildPrompt()
            }
        ]
    };

    try {
        const response = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const text = await response.text();
            throw new Error(text || "请求失败");
        }

        const data = await response.json();
        resultEl.textContent = data.output || "模型没有返回内容。";
    } catch (error) {
        resultEl.textContent = `请求失败：${error.message}`;
    } finally {
        resultEl.classList.remove("loading");
    }
}

submitBtn.addEventListener("click", handleSubmit);

loadState();
renderList();
updateStatus();
