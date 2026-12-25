<script setup lang="ts">
import { onMounted, ref, computed, shallowRef } from 'vue'
import {
  PhX,
  PhCheck,
  PhPlus,
  PhShuffle,
  PhListNumbers,
  PhCaretRight,
  PhBookOpen,
  PhDownloadSimple,
  PhUploadSimple,
  PhFileText,
  PhQuestion,
  PhKeyboard,
  PhDatabase,
  PhInfo,
  PhNotebook,
  PhChatCircleText,
} from '@phosphor-icons/vue'
import SoundSettings from './SoundSettings.vue'
import { touchDevice, touchKeyboard, toggleTouchKeyboard } from '../adapters/touchKeyboard'
import { useStudy, type Panel } from '../stores/study'
import { duration, stats } from '../core/statistics'
import { previewImport, customDeck } from '../core/library'
import type { Profile } from '../core/profile'
import { finished } from '../core/training'
defineProps<{ speech: boolean }>()
const s = useStudy()
function setSerif(enabled: boolean) {
  s.prefs.serif = enabled
  s.persist()
}
function setAccent(value:'en-US'|'en-GB'){
  s.prefs.accent=value
  s.persist()
}
const labels: Record<Panel, string> = {
  books: '选择词库',
  chapters: '章节与顺序',
  settings: '练习设置',
  import: '导入自定义词库',
  backup: '备份与恢复',
  history: '学习记录',
  list: '本章词表',
  mistakes: '本章错词',
  empty: '长期错词本',
  sources: '关于 Lexrill',
  keys: '快捷键',
  rules: '统计说明',
}
const modal = ref<HTMLDialogElement>()
const size = ref(s.prefs.size),
  random = ref(s.prefs.random)
const validSize = computed(() => Number.isInteger(size.value) && size.value >= 1 && size.value <= 200)
const pages = computed(() => (validSize.value ? Math.ceil(s.deck!.count / size.value) : 0))
const search = ref(''),
  filename = ref(''),
  error = ref(''),
  busy = ref(false)
const preview = shallowRef<ReturnType<typeof previewImport>>()
const restored = shallowRef<Profile>()
const rows = computed(() =>
  (s.panel === 'list' ? s.session.order : s.score.wrong)
    .map((id) => s.lookup.get(id)!)
    .filter(
      (e) => e && (e.text + ' ' + e.meaning).toLowerCase().includes(search.value.trim().toLowerCase()),
    ),
)
const completed = computed(
  () =>
    new Set(
      s.data.sessions
        .filter(
          (r) =>
            finished(r) &&
            r.deck === s.session.deck &&
            r.size === size.value &&
            r.random === random.value &&
            r.mode === s.session.mode,
        )
        .map((r) => r.chapter),
    ),
)
const history = computed(() =>
  s.data.sessions
    .filter((r) => r.attempts.some((a) => a.first.length))
    .sort((a, b) => b.updated - a.updated),
)
const show = ref(15)
const names = { copy: '跟打', recall: '默写', review: '错词', sentence: '短句', retry: '重练' }
const date = (n: number) =>
  new Date(n).toLocaleString('zh-CN', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
function close() {
  s.open()
}
function configure(page: number) {
  if (!validSize.value) return
  const mode = s.session.mode
  s.prefs.size = size.value
  s.prefs.random = random.value
  s.select(s.session.deck, mode === 'review' || mode === 'retry' ? undefined : mode, page)
}
async function readFile(event: Event) {
  const field = event.target as HTMLInputElement,
    file = field.files?.[0]
  if (!file) return
  busy.value = true
  error.value = ''
  preview.value = undefined
  restored.value = undefined
  try {
    const importing = s.panel === 'import'
    if (file.size > (importing ? 10 : 80) * 1024 * 1024) throw Error('文件太大，请分批处理')
    const text = await file.text()
    if (importing) {
      if (!/\.(json|csv)$/i.test(file.name)) throw Error('请选择 CSV 或 JSON 文件')
      filename.value = file.name.replace(/\.[^.]+$/, '').slice(0, 60)
      preview.value = previewImport(text, /\.csv$/i.test(file.name) ? 'csv' : 'json')
    } else restored.value = await s.inspect(text)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    busy.value = false
    field.value = ''
  }
}
async function apply() {
  busy.value = true
  try {
    if (preview.value) await s.add(customDeck(filename.value.trim(), preview.value))
    else if (restored.value) await s.restore(restored.value)
  } catch (e) {
    error.value = '操作失败，' + (e as Error).message
  } finally {
    busy.value = false
  }
}
function spot(e: PointerEvent) {
  const target = e.currentTarget as HTMLElement,
    rect = target.getBoundingClientRect()
  target.style.setProperty('--px', e.clientX - rect.left + 'px')
  target.style.setProperty('--py', e.clientY - rect.top + 'px')
}
function chooseStrategy(key: 'restart' | 'backspace') {
  s.prefs.strategy = key
  if (key === 'restart' && s.attempt?.blocked) {
    s.attempt.blocked = ''
    s.attempt.cursor = 0
  }
  s.persist()
}
const options = [
  ['showMeaning', '显示中文释义'],
  ['speak', '自动朗读'],
  ['theme', '深色主题'],
] as const
function toggle(k: (typeof options)[number][0]) {
  if (k === 'theme') s.prefs.theme = s.prefs.theme === 'dark' ? 'light' : 'dark'
  else s.prefs[k] = !s.prefs[k]
  s.persist()
}
onMounted(() => modal.value?.showModal())
</script>
<template>
  <dialog
    ref="modal"
    class="panel glass"
    aria-labelledby="panel-title"
    @cancel.prevent="close"
    @click.self="close"
    @pointermove="spot"
  >
    <div class="panel-inner">
      <header>
        <h2 id="panel-title">{{ labels[s.panel!] }}</h2>
        <button aria-label="关闭" class="close" @click="close"><PhX /></button>
      </header>
      <div class="panel-content">
        <template v-if="s.panel === 'books'">
          <template v-for="section in ['单词', '短句', '自定义']" :key="section">
            <h3>{{ section }}</h3>
            <button
              class="row bookrow"
              v-for="h in s.headers.filter((h) =>
                section === '自定义'
                  ? h.id.startsWith('custom-')
                  : !h.id.startsWith('custom-') && h.kind === (section === '单词' ? 'word' : 'sentence'),
              )"
              :key="h.id"
              @click="s.select(h.id)"
            >
              <span class="badge"><PhBookOpen v-if="h.kind === 'word'" /><PhChatCircleText v-else /></span>
              <b>{{ h.name }}</b><small
                >{{ h.count.toLocaleString('en-US') }} {{ h.kind === 'word' ? '词' : '句' }}</small
              >
              <PhCheck v-if="s.session.deck === h.id" class="pink" /><PhCaretRight v-else />
            </button>
            <button v-if="section === '自定义'" class="soft wide" @click="s.open('import')">
              <PhPlus />导入 CSV / JSON
            </button>
          </template>
          <button class="link" @click="s.open('sources')">词库来源与许可</button>
        </template>
        <template v-if="s.panel === 'chapters'">
          <label class="row"
            >每章{{ s.deck?.kind === 'sentence' ? '句' : '词' }}数<input
              class="field"
              aria-label="每章数量"
              type="number"
              min="1"
              max="200"
              v-model.number="size"
          /></label>
          <div class="row">
            练习顺序
            <div class="pair" :class="{ second: random }">
              <button :aria-pressed="!random" @click="random = false"><PhListNumbers />顺序</button>
              <button :aria-pressed="random" @click="random = true"><PhShuffle />随机</button>
            </div>
          </div>
          <p v-if="!validSize" class="error">请输入 1 到 200 的整数。</p>
          <p v-else-if="size !== s.prefs.size || random !== s.prefs.random">
            切换后分开保存进度，原有记录仍会保留。
          </p>
          <button class="primary wide" :disabled="!validSize" @click="s.reconfigure(size, random)">
            应用设置
          </button>
          <h3>{{ s.deck?.name }} · 共 {{ pages }} 章</h3>
          <div class="chapter-grid">
            <button
              v-for="page in pages"
              :key="page"
              :aria-label="'第 ' + page + ' 章'"
              :class="{
                current:
                  page === s.session.chapter + 1 && s.prefs.size === size && random === s.prefs.random,
                complete: completed.has(page - 1),
              }"
              @click="configure(page - 1)"
            >
              {{ page }}<PhCheck v-if="completed.has(page - 1)" />
            </button>
          </div>
        </template>
        <template v-if="s.panel === 'settings'">
          <button v-if="touchDevice" class="row" role="switch" :aria-checked="touchKeyboard" @click="toggleTouchKeyboard">
            内置英文键盘<span class="switch" />
          </button>
          <p v-if="touchDevice">关闭后，点按练习单词即可使用系统输入法。</p>
          <div class="row">
            输错时
            <div class="pair" :class="{ second: s.prefs.strategy === 'backspace' }">
              <button :aria-pressed="s.prefs.strategy === 'restart'" @click="chooseStrategy('restart')">
                整词重打
              </button>
              <button :aria-pressed="s.prefs.strategy === 'backspace'" @click="chooseStrategy('backspace')">
                退格纠错
              </button>
            </div>
          </div>
          <div class="row">
            字体风格
            <div class="pair" :class="{ second: s.prefs.serif }">
              <button :aria-pressed="!s.prefs.serif" @click="setSerif(false)">
                <span class="font-sample" aria-hidden="true">Aa</span>默认
              </button>
              <button :aria-pressed="s.prefs.serif" @click="setSerif(true)">
                <span class="font-sample book-type" aria-hidden="true">Aa</span>衬线
              </button>
            </div>
          </div>
          <div class="row">
            朗读口音
            <div class="pair" :class="{ second: s.prefs.accent === 'en-GB' }">
              <button
                :aria-pressed="s.prefs.accent === 'en-US'"
                @click="setAccent('en-US')"
              >
                美式
              </button>
              <button
                :aria-pressed="s.prefs.accent === 'en-GB'"
                @click="setAccent('en-GB')"
              >
                英式
              </button>
            </div>
          </div>
          <button
            v-for="[key, title] in options"
            :key="key"
            role="switch"
            :aria-checked="key === 'theme' ? s.prefs.theme === 'dark' : s.prefs[key]"
            class="row"
            @click="toggle(key)"
          >
            {{ title }}<span class="switch" />
          </button>
          <p>
            {{
              speech
                ? '优先使用所选英语语音，缺失时使用其他英语语音。系统语音可能需要联网。'
                : '英语语音不可用，请检查浏览器权限或安装系统英语语音包。'
            }}词库音标来自词典，切换口音只改变朗读。
          </p>
          <SoundSettings />
          <hr />
          <button class="row" @click="s.open('chapters')"><PhShuffle />章节与顺序<PhCaretRight /></button>
          <button class="row" @click="s.open('import')"><PhUploadSimple />导入词库<PhCaretRight /></button>
          <button class="row" @click="s.open('backup')"><PhDatabase />备份与恢复<PhCaretRight /></button>
          <button class="row" @click="s.open('keys')"><PhKeyboard />快捷键<PhCaretRight /></button>
          <button class="row" @click="s.open('rules')"><PhQuestion />统计说明<PhCaretRight /></button>
          <button class="row" @click="s.open('sources')"><PhInfo />关于和许可<PhCaretRight /></button>
        </template>
        <template v-if="s.panel === 'import' || s.panel === 'backup'">
          <template v-if="s.panel === 'import'">
            <p>选择 UTF-8 编码的 CSV 或 JSON 数组。单词与短句请分开导入，中文释义必填。仅保存在本机。</p>
            <pre>
word,phonetic,pos,meaning
river,ˈrɪvə,n.,河流</pre>
            <pre>[{"sentence":"It's late.","meaning":"很晚了。"}]</pre>
          </template>
          <template v-else>
            <p>导出全部练习记录、错词、设置和自定义词库。更换设备或站点前，请先保存备份。</p>
            <button class="primary wide" @click="s.download"><PhDownloadSimple />导出 JSON 备份</button>
            <h3>从文件恢复</h3>
          </template>
          <label class="filepicker"
            ><PhFileText />{{ busy ? '正在校验…' : '选择文件'
            }}<input
              type="file"
              :accept="s.panel === 'import' ? '.csv,.json' : '.json'"
              :disabled="busy"
              @change="readFile"
          /></label>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
          <template v-if="preview">
            <p>
              可导入 {{ preview.entries.length }} 条 · 重复 {{ preview.duplicates }} 条 · 错误
              {{ preview.errors.length }} 条
            </p>
            <p v-if="preview.missing">{{ preview.missing }} 条缺少音标或词性，导入后只显示已有内容。</p>
            <p v-for="e in preview.errors.slice(0, 5)" :key="e" class="error">{{ e }}</p>
            <label class="row">词库名<input class="field name" v-model="filename" maxlength="60" /></label>
            <button
              class="primary wide"
              @click="apply"
              :disabled="busy || !!preview.errors.length || !filename.trim() || !preview.entries.length"
            >
              导入并练习
            </button>
          </template>
          <template v-if="restored">
            <p>
              备份含 {{ restored.sessions.length }} 组练习、{{
                restored.custom.length
              }}
              个自定义词库。恢复会替换本机全部学习记录和设置。
            </p>
            <button class="primary wide" :disabled="busy" @click="apply">确认替换并恢复</button>
          </template>
        </template>
        <template v-if="s.panel === 'list' || s.panel === 'mistakes'">
          <template v-if="s.panel === 'mistakes'">
            <button v-if="s.score.wrong.length" class="primary wide" @click="s.retryErrors()">
              重练本章错词
            </button>
            <p v-else>本章暂时没有错词。</p>
            <button class="row" @click="s.open('empty')">
              <PhNotebook />长期错词本 · {{ s.queued.length }} 条<PhCaretRight />
            </button>
          </template>
          <input
            v-if="s.panel === 'list'"
            type="search"
            class="field wide"
            placeholder="搜索本章拼写或释义"
            v-model="search"
          />
          <p v-if="search && !rows.length">未找到匹配词条。</p>
          <div v-for="e in rows" :key="e.id" class="entry">
            <b>{{ e.text }}</b> <small>{{ e.phonetic }}</small>
            <p>{{ e.pos }} {{ e.meaning }}</p>
          </div>
        </template>
        <template v-if="s.panel === 'empty'">
          <p>
            {{
              s.queued.length ? '选择词库，开始定向复习。' : '暂时没有需要复习的词。'
            }}不同练习中累计答错两次会收录，连续两次复习一遍答对后移出。同一题重打只记一次答错。
          </p>
          <template v-for="h in s.headers" :key="h.id">
            <button
              class="row"
              v-if="s.queued.some(([, r]) => r.deck === h.id)"
              @click="s.select(h.id, 'review', 0, true)"
            >
              {{ h.name }} · {{ s.queued.filter(([, r]) => r.deck === h.id).length }} 条<PhCaretRight />
            </button>
          </template>
          <button class="soft wide" @click="close">返回练习</button>
        </template>
        <template v-if="s.panel === 'history'">
          <div class="history-totals">
            <div>
              <small>累计练习</small><b>{{ duration(s.previousTime + s.score.ms) }}</b>
            </div>
            <div>
              <small>完成词句</small><b>{{ history.reduce((n, r) => n + r.index, 0) }}</b>
            </div>
            <div>
              <small>待复习</small><b>{{ s.queued.length }}</b>
            </div>
          </div>
          <div class="actions">
            <button class="soft" @click="s.open('empty')">长期错词本</button
            ><button class="soft" @click="s.open('backup')">备份与恢复</button>
          </div>
          <h3>最近练习</h3>
          <p v-if="!history.length">输入第一个字母后，这里会记录练习进度。</p>
          <div class="entry" v-for="r in history.slice(0, show)" :key="r.id">
            <b
              >{{ s.headers.find((h) => h.id === r.deck)?.name }} · {{ names[r.mode] }} · {{ r.index }}/{{
                r.order.length
              }}</b
            >
            <small>{{ date(r.updated) }}</small>
            <p>
              第 {{ r.chapter + 1 }} 章 · {{ duration(stats(r).ms) }} · {{ stats(r).wpm ?? '—' }} WPM ·
              {{ stats(r).accuracy ?? '—' }}% · 错 {{ stats(r).wrong.length }} 条
            </p>
          </div>
          <button v-if="history.length > show" class="soft wide" @click="show += 15">查看更多</button>
        </template>
        <template v-if="s.panel === 'keys'">
          <div
            class="row"
            v-for="[key, name] in [
              ['Enter', '重听当前词句'],
              ['Ctrl + Shift + Y', '显示或隐藏释义'],
              ['Esc', '暂停、继续或关闭面板'],
              ['Backspace', '退格纠错'],
              ['Ctrl + Shift + X', '打开词条菜单'],
              ['Tab', '移动焦点'],
            ]"
            :key="key"
          >
            {{ name }}<kbd>{{ key }}</kbd>
          </div>
          <p>请使用英文输入法，区分大小写。点按单词区域即可重新聚焦。失焦时自动停表。</p>
        </template>
        <template v-if="s.panel === 'rules'">
          <h3>标准化 WPM</h3>
          <p>
            每 5
            个有效字符折算为一个标准词，再除以有效练习分钟数。短句的空格和标点计入，重复键入不重复计数。为避免起步时读数跳动，练习满一秒后开始显示速度。
          </p>
          <h3>首次按键正确率</h3>
          <p>每个位置只看第一次尝试。用首次正确的位置数除以已尝试位置数。退格和整词重打都保留首次结果。</p>
          <h3>练习时间</h3>
          <p>
            从首次有效输入或手动继续起计时，暂停、打开面板、失焦或离开页面时停止。累计时间可在学习记录中查看。
          </p>
          <h3>错词</h3>
          <p>
            本章错词按词条去重。一个词在两次不同练习中出错后加入长期错词本，连续两次复习一次答对后移出。
          </p>
        </template>
        <template v-if="s.panel === 'sources'">
          <h3>词库来源</h3>
          <p>
            考试标签和单词数据来自 ECDICT 普通版 39cfb96，按 MIT
            许可使用。考试库之间有重叠，仅作备考参考。日常场景经选词，计算机专业释义和短句由 Lexrill
            独立整理。
          </p>
          <a href="./data/SOURCES.md" target="_blank">查看完整来源与处理说明</a>
          <a href="./data/ECDICT-LICENSE.txt" target="_blank">ECDICT · Copyright (c) 2025 Linwei</a>
          <a href="./notices.txt" target="_blank">音效、字体、图标与依赖许可</a>
          <h3>本地学习</h3>
          <p>学习记录保存在当前浏览器中，清除站点数据前请备份。发音由浏览器提供，部分系统语音可能联网。</p>
        </template>
      </div>
    </div>
  </dialog>
</template>
