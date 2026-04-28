const characters = [
    "明日香(EVA)",
    "绫波丽(EVA)",
    "葛城美里(EVA)",
    "木之本樱(魔卡少女樱)",
    "Saber(Fate)",
    "远坂凛(Fate)",
    "间桐樱(Fate)",
    "艾莉丝(无职转生)",
    "洛琪希(无职转生)",
    "希露菲(无职转生)",
    "艾米莉亚(Re:0)",
    "蕾姆(Re:0)",
    "拉姆(Re:0)",
    "茵蒂克丝(魔禁)",
    "御坂美琴(魔禁)",
    "食蜂操祈(魔禁)",
    "堀北铃音(实教)",
    "轻井泽惠(实教)",
    "一之濑帆波(实教)",
    "坂柳有栖(实教)",
    "时崎狂三(约会大作战)",
    "夜刀神十香(约会大作战)",
    "五河琴里(约会大作战)",
    "鸢一折纸(约会大作战)",
    "加藤惠(路人女主的养成方式)",
    "霞之丘诗羽(路人女主的养成方式)",
    "英梨梨(路人女主的养成方式)",
    "八奈见杏菜(败犬女主太多了)",
    "烧盐柠檬(败犬女主太多了)",
    "小鞠知花(败犬女主太多了)",
    "马剃天爱星(败犬女主太多了)"
];

const ratings = [
    { value: "非常讨厌", label: "非常讨厌" },
    { value: "比较讨厌", label: "比较讨厌" },
    { value: "无感", label: "无感" },
    { value: "比较喜欢", label: "比较喜欢" },
    { value: "非常喜欢", label: "非常喜欢" },
    { value: "不认识", label: "不认识" }
];

const listEl = document.getElementById("character-list");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");
const remainCountEl = document.getElementById("remain-count");
const resultEl = document.getElementById("result");

const state = {};
const storageKey = "xp-analyzer-selections-v1";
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
    statusEl.textContent = remain === 0 ? "可以提交了" : `还差 ${remain} 个角色未选择`;
}

function buildPrompt() {
    const validSelections = characters
        .map((name, index) => ({ name, rating: state[index] }))
        .filter(item => item.rating !== "不认识" && item.rating !== "无感");

    if (validSelections.length === 0) {
        return "用户对所有角色都不认识或无感。请用纯文本狠狠吐槽这个现充或者萌新，不要用任何Markdown符号。";
    }

    const lines = validSelections.map(item => `${item.name}: ${item.rating}`);

    // 核心改动：强调【纯文本】输出，禁用Markdown，用中文括号区分段落
    return `以下是该用户的真实二次元角色评价数据（已过滤无感数据）：
${lines.join("\n")}

请根据以上偏好，深度剖析该用户的底层逻辑，输出一份《潜意识与XP分析书》。
在分析完毕后,请再根据用户的XP,为用户推荐几部符合他XP的番剧

【格式绝对要求】
1. 必须使用真正的纯文本输出！
2. 绝对禁止使用任何 Markdown 语法（不要出现 #、*、-、>、\` 等符号）。
3. 使用【】作为段落标题，段落之间用一个空行隔开。
`;
}

async function handleSubmit() {
    if (submitBtn.disabled) return;

    resultEl.classList.add("loading");
    resultEl.textContent = "分析中，请稍等...";

    const systemPrompt = `你是一位深耕二次元多年、极具洞察力且极其毒舌的心理侧写师。
你的任务是根据用户对二次元女性角色的喜恶，精准逆推他们的真实性格和隐藏XP。
你的分析不需要客观中立，要充满娱乐性、吐槽精神，经常使用二次元梗，说话直击痛点。`;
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
