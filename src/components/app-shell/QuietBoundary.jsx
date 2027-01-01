import { Component } from 'react'

/**
 * Boundary for late-loading page decorations: on failure it renders nothing and never reloads, so a
 * missing chunk cannot throw away the page being read. The reporter files the
 * fault unless `onFail` claims it.
 */
export default class QuietBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  // The caller hears about the failure to offer the piece again; the error carries the address to retry.
  componentDidCatch(error) {
    if (this.props.onFail) this.props.onFail(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}
