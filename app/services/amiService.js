const AsteriskAmi = require('asterisk-ami-client');
const config = require('config');
const log = console;
const { logEvent } = require('./callLogService');

const amiCfg = config.get('ami');

class AmiService {
  constructor() {
    this.client = new AsteriskAmi();
    this.connected = false;
    this.channelMap = new Map(); // map uniqueid -> phone
  }

  async connect() {
    try {
      await this.client.connect(amiCfg.username, amiCfg.password, {host: amiCfg.host, port: amiCfg.port});
      this.connected = true;
      log.log('AMI connected');

      // Listen to events
      this.client.on('event', (evt) => {
        try {
          this._handleEvent(evt);
        } catch (e) {
          console.error('Event handler error:', e);
        }
      });

      this.client.on('disconnect', () => {
        this.connected = false;
        log.warn('AMI disconnected');
      });
    } catch (err) {
      console.error('AMI connect error:', err);
      throw err;
    }
  }

  async originateViaChannel(channel, callerId = 'Campaign <1000>', timeout = 30000, playbackFile = config.get('playbackFile')) {
    const action = {
      Action: 'Originate',
      Channel: channel,
      CallerID: callerId,
      Timeout: timeout,
      Async: 'true',
      Application: 'Playback',
      Data: playbackFile
    };

    try {
      const res = await this.client.action(action);
      return res;
    } catch (err) {
      throw err;
    }
  }

  _handleEvent(evt) {
    const evtName = evt && evt.event ? evt.event : (evt.Event || '');
    if (!evtName) return;

    const event = evtName.toString();
    const uniqueid = evt.uniqueid || evt.Uniqueid || evt.UniqueID || '';
    const channel = evt.channel || evt.Channel || '';

    if (event.toLowerCase() === 'originateresponse' || event.toLowerCase() === 'originateresponse') {
      const response = evt.response || evt.Response || '';
      const origChannel = evt.channel || evt.Channel || '';
      const origUnique = evt.uniqueid || evt.Uniqueid || '';
      const phone = this._phoneFromChannel(origChannel) || evt.exten || evt.Exten || '';
      logEvent({ phone, uniqueid: origUnique, event: 'OriginateResponse', result: response, raw: JSON.stringify(evt) });
    }

    if (event.toLowerCase() === 'newchannel') {
      const ch = evt.channel || evt.Channel || '';
      const callerNum = evt.calleridnum || evt.CallerIDNum || '';
      if (evt.uniqueid || evt.Uniqueid) {
        const uid = evt.uniqueid || evt.Uniqueid;
        const phone = this._extractNumberFromChannel(ch) || callerNum || '';
        if (phone) this.channelMap.set(uid, phone);
        logEvent({ phone, uniqueid: uid, event: 'NewChannel', result: '', raw: JSON.stringify(evt) });
      }
    }

    if (event.toLowerCase() === 'dial') {
      const dest = evt.destuniqueid || evt.destuniqueid || '';
      const dialstatus = evt.dialstatus || evt.Dialstatus || evt.DialStatus || '';
      const destNumber = evt.dialstring || evt.destcalleridnum || evt.DestCallerIDNum || '';
      const uid = evt.uniqueid || evt.Uniqueid || '';
      const phone = this.channelMap.get(uid) || this._extractNumberFromChannel(evt.channel || evt.Channel || '') || '';
      logEvent({ phone, uniqueid: uid, event: 'Dial', result: dialstatus || destNumber, raw: JSON.stringify(evt) });
    }

    if (event.toLowerCase() === 'hangup' || event.toLowerCase() === 'hanguprequest') {
      const uid = evt.uniqueid || evt.Uniqueid || '';
      const cause = evt.cause || evt.Cause || evt.cause_cn || '';
      const duration = evt.duration || evt.Duration || '';
      const phone = this.channelMap.get(uid) || this._extractNumberFromChannel(evt.channel || evt.Channel || '') || '';
      logEvent({ phone, uniqueid: uid, event: 'Hangup', result: cause, duration: duration, raw: JSON.stringify(evt) });
      if (uid && this.channelMap.has(uid)) this.channelMap.delete(uid);
    }
  }

  _extractNumberFromChannel(channel) {
    try {
      if (!channel) return '';
      const parts = channel.split('/');
      if (parts.length >= 2) {
        const last = parts[parts.length - 1];
        const num = last.split('-')[0];
        const cleaned = num.replace(/[^0-9\+]/g, '');
        if (cleaned.length >= 6) return cleaned;
      }
    } catch (e) { }
    return '';
  }

  _phoneFromChannel(channel) {
    return this._extractNumberFromChannel(channel);
  }
}

module.exports = new AmiService();
