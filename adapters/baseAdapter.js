/**
 * 全アダプター共通の基底クラスおよびDOM操作ユーティリティ
 */

export class BaseAdapter {
  constructor(name) {
    this.name = name;
  }

  /**
   * 現在のページがこのアダプターの対象であるかを判定
   * @param {Location} location
   * @param {Document} document
   * @returns {boolean}
   */
  matches(location, document) {
    return false;
  }

  /**
   * フォームへの自動入力を実行
   * @param {Object} profile 共通プロフィールオブジェクト
   * @param {Document} document
   * @returns {Promise<{ success: boolean, filledCount: number, message?: string }>}
   */
  async fill(profile, document) {
    throw new Error('fill method must be implemented by subclasses');
  }

  /**
   * input / textarea に値を設定し、関連イベントを確実にディスパッチ
   */
  setInputValue(element, value) {
    if (!element || value === undefined || value === null) return false;
    
    // 値を設定
    element.value = String(value);

    // 各種イベントを発火 (jQuery / React / 標準JS への通知)
    element.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
    element.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    element.dispatchEvent(new Event('blur', { bubbles: true, cancelable: true }));

    this.highlightElement(element);
    return true;
  }

  /**
   * select 要素の値を選択
   * @param {HTMLSelectElement} selectEl
   * @param {string} valueOrText value または option の表示テキスト
   */
  setSelectValue(selectEl, valueOrText) {
    if (!selectEl || valueOrText === undefined || valueOrText === null) return false;
    
    const target = String(valueOrText).trim();
    let matched = false;

    // 1. value 完全一致
    for (let i = 0; i < selectEl.options.length; i++) {
      if (selectEl.options[i].value === target) {
        selectEl.selectedIndex = i;
        matched = true;
        break;
      }
    }

    // 2. 表示テキスト完全一致
    if (!matched && target !== '') {
      for (let i = 0; i < selectEl.options.length; i++) {
        const text = selectEl.options[i].text.trim();
        if (text && text === target) {
          selectEl.selectedIndex = i;
          matched = true;
          break;
        }
      }
    }

    // 3. 表示テキスト前方一致（空オプションは除外）
    if (!matched && target !== '') {
      for (let i = 0; i < selectEl.options.length; i++) {
        const text = selectEl.options[i].text.trim();
        if (text && (text.startsWith(target) || target.startsWith(text))) {
          selectEl.selectedIndex = i;
          matched = true;
          break;
        }
      }
    }

    if (matched) {
      selectEl.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      selectEl.dispatchEvent(new Event('blur', { bubbles: true, cancelable: true }));
      this.highlightElement(selectEl);
      return true;
    }
    return false;
  }

  /**
   * チェックボックスのチェック状態を設定
   */
  setChecked(element, checked = true) {
    if (!element) return false;
    if (element.checked !== checked) {
      element.checked = checked;
      element.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      element.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
    }
    this.highlightElement(element);
    return true;
  }

  /**
   * 入力成功した要素を視覚的にハイライト
   */
  highlightElement(element) {
    if (!element) return;
    element.classList.add('mypagefill-highlight');
    setTimeout(() => {
      element.classList.remove('mypagefill-highlight');
    }, 2000);
  }
}
