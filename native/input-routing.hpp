#pragma once

#include <algorithm>
#include <vector>

// Points are in window-local logical pixels, never Retina backing pixels.
// This state machine is deliberately independent of AppKit and the event tap.
namespace annotation_input {
struct Point { double x = 0, y = 0; };
struct Rect {
    double x = 0, y = 0, width = 0, height = 0;
    bool contains(Point p) const {
        return p.x >= x && p.y >= y && p.x < x + width && p.y < y + height;
    }
    Point clip(Point p) const {
        return {std::clamp(p.x, x, x + width), std::clamp(p.y, y, y + height)};
    }
};

enum class Route { Page, Controls, Ink, Record };
struct Layout {
    Rect area;
    std::vector<Rect> controls;
    bool recording = false, forceInk = false, typing = false;
    bool controlAt(Point p) const {
        for (const auto &r : controls) if (r.contains(p)) return true;
        return false;
    }
    Route hit(Point p, bool option, bool /* modified */, bool wheel = false) const {
        if (controlAt(p)) return Route::Controls;
        if (wheel || !area.contains(p) || option) return Route::Page;
        // Only the editor rectangle itself is a control. The next drag
        // outside commits text and starts ink on the same press.
        if (typing) return Route::Ink;
        return recording && !forceInk ? Route::Record : Route::Ink;
    }
};

enum class Action {
    Pass, Hold, BeginMove, Move, End, BeginEnd, InkClick, PageClick
};

class Contact {
    bool held_ = false, drawing_ = false, cancelled_ = false;
    double lastActivity_ = 0;
    Route route_ = Route::Page;
    Point start_{};
public:
    bool held() const { return held_; }
    bool drawing() const { return drawing_; }
    Route route() const { return route_; }
    Point start() const { return start_; }
    bool intercepted() const {
        return held_ && (route_ == Route::Ink || route_ == Route::Record);
    }
    void reset() { *this = Contact{}; }
    // A cancelled stroke must not hand an orphaned drag/up to another app.
    // Page/control drags that have already passed through remain untouched.
    void cancel() {
        if (!intercepted()) return;
        held_ = drawing_ = false;
        cancelled_ = true;
    }
    bool stale(double now, bool physicallyDown) const {
        return held_ && !physicallyDown && now - lastActivity_ >= .65;
    }
    Action down(Point p, Route route, double now = 0) {
        lastActivity_ = now;
        cancelled_ = false;
        start_ = p;
        route_ = route;
        held_ = true;
        drawing_ = false;
        return intercepted() ? Action::Hold : Action::Pass;
    }
    // A drag stays a drag even if it ends back on the starting pixel. Matching
    // ui.js, a distance of exactly four pixels is still a click.
    Action advance(Point p, bool released, double now = 0) {
        lastActivity_ = now;
        if (cancelled_) {
            if (released) reset();
            return Action::Hold;
        }
        const bool captured = intercepted();
        if (released) held_ = false;
        if (!captured) return Action::Pass;
        if (drawing_) {
            if (released) drawing_ = false;
            return released ? Action::End : Action::Move;
        }
        const double dx = p.x - start_.x, dy = p.y - start_.y;
        if (dx * dx + dy * dy > 16) {
            drawing_ = !released;
            return released ? Action::BeginEnd : Action::BeginMove;
        }
        if (!released) return Action::Hold;
        return route_ == Route::Record ? Action::PageClick : Action::InkClick;
    }
};
} // namespace annotation_input
