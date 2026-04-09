(function() {
  var defers = [];
  defer = function(f) { defers.push(f); };
  await = function() { defers.forEach(function(f) { f(); }); };
})();

defer(function() {
  var _video_assets = "https://static01.nyt.com/newsgraphics/2013/10/24/south-china-sea-videos/assets/" + (innerWidth > 1150 ? 720 : 480) + "/",
      _image_assets = "https://static01.nyt.com/newsgraphics/2013/10/24/south-china-sea-videos/assets/" + (innerWidth > 1150 ? 720 : 480) + "/";

  var mute = false,
      muteVolume = "volume",
      fixRatio = 16 / 9,
      fixHeight = innerWidth / fixRatio,
      fixTop = Math.round((innerHeight - fixHeight) / 2),
      fadeTop = Math.max(200, fixTop),
      fadeBottom = Math.min(innerHeight - 200, fixTop + fixHeight),
      fade = d3.interpolateRgb("#000", "#fff");

  var headline = d3.select(".navigation-headline");

  var sequence = d3.selectAll(".video-sequence")
      .datum(function() {
        return {
          first: !this.previousElementSibling,
          audio: this.getAttribute("data-audio"),
          length: this.querySelectorAll(".video").length
        };
      })
      .call(d3.behavior.watch()
        .on("scroll", sequencescrolled)
        .on("statechange", sequencestatechanged));

  var section = d3.selectAll(".video")
      .datum(function() {
        var previous = this.previousElementSibling,
            next = this.nextElementSibling;
        return {
          video: this.getAttribute("data-video"),
          animation: this.hasAttribute("data-animation"),
          first: !previous || !d3.select(previous).classed("video"),
          last: !next || !d3.select(next).classed("video")
        };
      });

  var sectionFixed = sequence.selectAll(".video")
      .each(function(d) { d.sequence = this.parentNode.__data__; })
      .call(d3.behavior.watch()
        .on("scroll", fixscrolled)
        .on("statechange", fixstatechanged));

  var container = section.select(".video-container");

  var video = container.filter(function(d) {
    return d.video && !this.querySelector('video') && !this.querySelector('img');
  }).append("video")
      .attr("preload", "none")
      .attr("poster", function(d) { return d.animation && !d.first ? _image_assets + d.video + "-poster.jpg?2" : null; })
      .property("loop", function(d) { return !d.animation; })
      .text("Your browser does not support this video.");

  video.append("source")
      .attr("src", function(d) { return _video_assets + d.video + ".mp4"; })
      .attr("type", "video/mp4");

  video.append("source")
      .attr("src", function(d) { return _video_assets + d.video + ".webm"; })
      .attr("type", "video/webm");

  if (!supportsViewportUnits()) sectionFixed.append("div")
      .style("height", fixHeight + "px");

  var containerFixed = sectionFixed.select(".video-container")
      .style("z-index", function(d) { return d.first || d.last ? 1 : 2; })
      .style("position", function(d) { return d.first || d.last ? "absolute" : "fixed"; })
      .style("top", function(d) { return d.first || d.last ? null : fixTop + "px"; })
      .style("display", function(d) { return d.first || d.last ? null : "none"; })
      .style("height", function(d) { return d.first || d.last ? null : fixHeight + "px"; });

  containerFixed.append("div")
      .attr("class", "video-sequence-indicator")
      .style("margin-top", function(d) { return -d.sequence.length * 1.4 / 2 + "em"; })
      .text(function(d, i) { return d3.range(d.sequence.length).map(function(j) { return i === j ? "●" : "○"; }).join("\n"); });

  var muteButton = d3.select(".navigation-volume")
      .on("click", muted);

  d3.select(window)
      .on("load.video", loaded)
      .on("resize.video", resized);

  d3.select("video")
      .attr("preload", "auto");

  resized();

  function loaded() {
    video.attr("preload", function(d) { return d.first ? "auto" : "none"; });
  }

  function muted() {
    mute = !mute;
    muteVolume = mute ? "_volume" : "volume";
    muteButton.classed("navigation-volume--muted", mute);
    d3.event.preventDefault();
    if (window.toggleOpenVideoSound) {
      var openVideoMuted = window.getOpenVideoMuted();
      if (mute !== openVideoMuted) {
        window.toggleOpenVideoSound();
      }
    }
    d3.selectAll("audio,video").interrupt().property("volume", mute
        ? function() { this._volume = this.volume; return 0; }
        : function() { return this._volume; });
  }

  function resized() {
    fixHeight = innerWidth / fixRatio;
    fixTop = Math.round((innerHeight - fixHeight) / 2);
    fadeTop = Math.max(200, fixTop);
    fadeBottom = Math.min(innerHeight - 200, fixTop + fixHeight);
    d3.select(".video-sequence:first-child").style("margin-top", fixTop + "px");
    containerFixed.style("height", fixHeight + "px").filter(function(d) {
      var rect = this.parentNode.getBoundingClientRect();
      return d.first ? rect.top < fixTop
          : d.last ? rect.bottom >= fixTop + fixHeight
          : true;
    }).style("top", fixTop + "px");
  }

  function fixscrolled(d) {
    if (d.first || d.last) {
      var fixed = (d.first && d3.event.rect.top < fixTop)
          || (d.last && d3.event.rect.bottom >= fixTop + fixHeight);
      d3.select(this.querySelector(".video-container"))
          .style("z-index", fixed ? 2 : 1)
          .style("position", fixed ? "fixed" : "absolute")
          .style("top", fixed ? fixTop + "px" : null);
    }

    var section = d3.select(this),
        container = section.select(".video-container"),
        videoNode = this.querySelector(".video-container video"),
        volume = 1;

    var opacityTop = d3.event.rect.top - fixHeight / 4,
        opacity = opacityTop > fixTop + fixHeight * 4 / 5 ? 0
          : !d.last && opacityTop < fixTop - fixHeight ? 0
          : opacityTop < fixTop ? 1
          : Math.max(0, Math.min(1, 1 - (opacityTop - fixTop) / (fixHeight / 5)));

    if (d.first) {
      if (videoNode) {
        volume = d3.event.rect.top < fixTop + fadeTop ? Math.max(0, Math.min(1, 1 - (d3.event.rect.top - fixTop) / fadeTop)) : 0;
        var play = d3.event.rect.top <= fixTop + fadeTop;
        if (videoNode.paused) {
          if (play && (!d.animation || (videoNode.currentTime < videoNode.duration && volume > .8))) {
            videoNode.play();
          }
        } else if (!play) {
          videoNode.pause();
        }
      }
      container.style("opacity", opacityTop >= fixTop - fixHeight ? 1 : 0);
    } else {
      container.style("opacity", opacity);
      if (videoNode) {
        if (videoNode.paused) {
          if (opacity) {
           if (!d.animation || (videoNode.currentTime < videoNode.duration && opacity > .8)) {
              videoNode.play();
            }
          } else if (videoNode.currentTime) {
            videoNode.currentTime = 0;
          }
        } else if (!opacity) {
          videoNode.pause();
          if (videoNode.currentTime) videoNode.currentTime = 0;
        }
      }
    }

    if (d.last) {
      if (videoNode) {
        volume = d3.event.rect.bottom < fadeBottom ? Math.max(0, Math.min(1, 1 - (fadeBottom - d3.event.rect.bottom) / fadeTop)) : 1;
        var play = d3.event.rect.bottom >= fadeBottom - fadeTop;
        if (videoNode.paused) {
          if (play && (!d.animation || (videoNode.currentTime < videoNode.duration && volume > .8))) {
            videoNode.play();
          }
        } else if (!play) {
          videoNode.pause();
        }
      }
    }

    section.select(".video-caption").style("opacity", opacityTop > fixTop ? (d.first ? 1 : Math.max(0, 1 - (opacityTop - fixTop) / (fixHeight / 5)))
        : opacityTop > fixTop - fixHeight * 4 / 5 ? 1
        : d.last ? 1 : Math.max(0, (opacityTop - fixTop + fixHeight * 4 / 5) / (fixHeight / 5) + 1));

    if (videoNode) {
      videoNode[muteVolume] = volume = volume !== 1 ? volume
          : opacityTop < fixTop - fixHeight ? 0
          : opacityTop < fixTop - fixHeight / 2 ? Math.max(0, Math.min(1, (opacityTop - fixTop + fixHeight) / (fixHeight / 2)))
          : opacity;

      if (d.first && d.sequence.first) headline.style("opacity", 1 - volume);
    }
  }

  function fixstatechanged(d) {
    d3.select(this.querySelector(".video-container"))
        .style("display", d3.event.state ? null : "none")
      .select("video")
        .each(function() {
          if (!d3.event.state) {
            if (!this.paused) this.pause();
            if (this.currentTime) this.currentTime = 0;
          }
        });

    if (d.first && d.sequence.first && !d3.event.state) headline.style("opacity", null);
  }

  function sequencescrolled() {
    var opacity = Math.max(0, Math.min(1, d3.event.rect.bottom < fadeBottom ? (fadeBottom - d3.event.rect.bottom) / fadeTop
        : d3.event.rect.top < fixTop + fadeTop ? (d3.event.rect.top - fixTop) / fadeTop
        : 1));
    d3.select("body").style("background", fade(opacity));
    d3.select(this).select("audio").property(muteVolume, 1 - opacity);
  }

  function sequencestatechanged() {
    var sequence = d3.select(this),
        audio = sequence.select("audio");
    if (d3.event.state) {
      sequence.selectAll("video").each(function() { this.preload = "auto"; });
      audio.each(function() { this.play(); });
    } else {
      d3.select("body").style("background", null);
      audio.each(function() { this.pause(); });
    }
  }

  function supportsViewportUnits() {
    var element = d3.select("body").append("div").style("width", "50vw"),
        expected = innerWidth / 2,
        actual = parseFloat(element.style("width"));
    element.remove();
    return Math.abs(expected - actual) <= 1;
  }
});

(function() {
  var watched = [];

  d3.behavior.watch = function() {
    var event = d3.dispatch("statechange", "scroll");

    function watch(selection) {
      selection.each(function(i) {
        watched.push({
          element: this,
          state: 0,
          index: i,
          event: event
        });
      });
    }

    return d3.rebind(watch, event, "on");
  };

  d3.select(window)
      .on("resize.watch", watch_scrolled)
      .on("scroll.watch", watch_scrolled)
      .on("DOMContentLoaded.watch", watch_scrolled);

  function watch_scrolled() {
    watched.forEach(function(watch) {
      var rect = watch.element.getBoundingClientRect();
      if (rect.top + rect.height < 0 || rect.bottom - rect.height - innerHeight > 0) {
        watch_state(watch, 0);
      } else {
        var t = rect.top / (innerHeight - rect.height);
        watch_state(watch, t < 0 || t > 1 ? 1 : 2);
        watch_dispatch(watch, {type: "scroll", offset: t, rect: rect});
      }
    });
  }

  function watch_state(watch, state1) {
    var state0 = watch.state;
    if (state0 !== state1) watch_dispatch(watch, {
      type: "statechange",
      state: watch.state = state1,
      previousState: state0
    });
  }

  function watch_dispatch(watch, event) {
    var element = watch.element,
        sourceEvent = event.sourceEvent = d3.event;
    try {
      d3.event = event;
      watch.event[event.type].call(element, element.__data__, watch.index);
    } finally {
      d3.event = sourceEvent;
    }
  }

  await();
})();
