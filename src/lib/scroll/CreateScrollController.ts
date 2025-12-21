type ScrollControllerOptions = {
	getSections: () => NodeListOf<HTMLElement> | undefined;
	getNavbarOffsetPixels?: (currentSectionIndex: number) => number;
	getRotationDegrees?: (currentSectionIndex: number, sectionCount: number) => number;
	setCurrentSectionIndex: (sectionIndex: number) => void;
	setRotationDegrees: (rotationDegrees: number) => void;
	getIsScrolling: () => boolean;
	setIsScrolling: (isScrolling: boolean) => void;
	getCurrentSectionIndex: () => number;
};

export const createScrollController = (options: ScrollControllerOptions) => {
	const TOUCH_SNAP_THRESHOLD_PIXELS = 15;
	let touchHasActiveGesture = false;
	let touchStartPointerY = 0;

	const getNavbarHeightPixels = () => (window.innerWidth < 1024 ? 56 : 88);

	const getNavbarOffsetPixels =
		options.getNavbarOffsetPixels ??
		((currentSectionIndex) => (currentSectionIndex === 0 ? getNavbarHeightPixels() : 0));
	const getRotationDegrees = options.getRotationDegrees ?? (() => 0);

	const scrollToSection = (targetSectionIndex: number) => {
		const sections = options.getSections();
		if (!sections) return;

		const selectedSection = sections.item(targetSectionIndex);
		if (!selectedSection) return;

		const navbarOffsetPixels = getNavbarOffsetPixels(targetSectionIndex);

		const selectedSectionRect = selectedSection.getBoundingClientRect();
		const targetScrollTop = window.scrollY + selectedSectionRect.top - navbarOffsetPixels;

		window.scrollTo({ top: targetScrollTop, behavior: 'smooth' });

		window.setTimeout(() => {
			options.setIsScrolling(false);
		}, 500);
	};

	const updateSection = (nextSectionIndex: number) => {
		const sections = options.getSections();
		if (!sections) return;

		const sectionCount = sections.length;
		if (sectionCount === 0) return;

		const clampedSectionIndex = Math.max(0, Math.min(nextSectionIndex, sectionCount - 1));
		options.setCurrentSectionIndex(clampedSectionIndex);
		options.setRotationDegrees(getRotationDegrees(clampedSectionIndex, sectionCount));
		scrollToSection(clampedSectionIndex);
	};

	const simulateScroll = () => {
		if (options.getIsScrolling()) return;
		options.setIsScrolling(true);

		const sections = options.getSections();
		if (!sections) {
			options.setIsScrolling(false);
			return;
		}

		const currentSectionIndex = options.getCurrentSectionIndex();
		const nextSectionIndex =
			currentSectionIndex !== sections.length - 1 ? currentSectionIndex + 1 : 0;
		updateSection(nextSectionIndex);
	};

	const handleWheel = (event: WheelEvent) => {
		event.preventDefault();
		if (options.getIsScrolling()) return;
		options.setIsScrolling(true);

		const sections = options.getSections();
		if (!sections) {
			options.setIsScrolling(false);
			return;
		}

		const currentSectionIndex = options.getCurrentSectionIndex();
		const nextSectionIndex =
			event.deltaY > 0
				? Math.min(currentSectionIndex + 1, sections.length - 1)
				: Math.max(currentSectionIndex - 1, 0);

		updateSection(nextSectionIndex);
	};

	const handlePointerDown = (event: PointerEvent) => {
		if (event.pointerType !== 'touch') return;
		touchStartPointerY = event.clientY;
		touchHasActiveGesture = true;
	};

	const handlePointerUp = (event: PointerEvent) => {
		if (event.pointerType !== 'touch') return;
		if (!touchHasActiveGesture) return;

		event.preventDefault();
		touchHasActiveGesture = false;

		if (options.getIsScrolling()) return;
		options.setIsScrolling(true);

		const sections = options.getSections();
		if (!sections) {
			options.setIsScrolling(false);
			return;
		}

		const currentSectionIndex = options.getCurrentSectionIndex();
		const deltaY = event.clientY - touchStartPointerY;

		if (Math.abs(deltaY) < TOUCH_SNAP_THRESHOLD_PIXELS) {
			options.setIsScrolling(false);
			return;
		}

		const nextSectionIndex =
			deltaY < 0
				? Math.min(currentSectionIndex + 1, sections.length - 1)
				: Math.max(currentSectionIndex - 1, 0);

		updateSection(nextSectionIndex);
	};

	const handlePointerCancel = (event: PointerEvent) => {
		if (event.pointerType !== 'touch') return;
		touchHasActiveGesture = false;
	};

	const attach = () => {
		window.addEventListener('wheel', handleWheel, { passive: false });
		window.addEventListener('pointerdown', handlePointerDown, { passive: false });
		window.addEventListener('pointerup', handlePointerUp, { passive: false });
		window.addEventListener('pointercancel', handlePointerCancel, { passive: false });
	};

	const detach = () => {
		window.removeEventListener('wheel', handleWheel);
		window.removeEventListener('pointerdown', handlePointerDown);
		window.removeEventListener('pointerup', handlePointerUp);
		window.removeEventListener('pointercancel', handlePointerCancel);
	};

	return {
		attach,
		detach,
		snapForward: simulateScroll,
		scrollToSectionIndex: (targetSectionIndex: number) => {
			if (options.getIsScrolling()) return;
			options.setIsScrolling(true);
			updateSection(targetSectionIndex);
		}
	};
};
